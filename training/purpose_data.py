"""Study how a short description predicts numeric design structure.

Inputs are the public Screen2Words summaries of existing views, not private
project requests. Link the public annotations by screen number only. Keep
one independent app in one split. Discard duplicate coordinates and exclude
repeated descriptions across splits before model fitting. Research only.
"""

from training import semantic_briefs as language, sequence_data as corpus
from training.semantic_briefs import np, LOCAL, sha256
from training.placement_data import DIRECTORY, SOURCES
from training.night_train import awake
from collections import defaultdict
from threadpoolctl import threadpool_limits
import csv
import re
import time
import argparse

ROOT = LOCAL / "screen-summaries"
SHA = "534df052d42344d9646f021b5c335ef35dfcc5879a86aedeed67e9d84efa09e5"
SOURCE = ROOT / "summaries.csv"
CACHE = ROOT / "embeddings-v1"
ROWS = ROOT / "linked-v1"
CAP = 96

# A second condition masks some direct anatomy terms; it is not guaranteed
# to erase all visual evidence. Both streams retain the same screen units.
UI = re.compile(
    r"\b(?:screens?|show(?:s|ing)?|displays?|displaying|list(?:s|ed|ing)?|buttons?|"
    r"(?:radio|check)?box(?:es)?|tabs?|columns?|rows?|images?|photos?|pictures?|"
    r"label[s]?|sliders?|switch(?:es)?|icons?|text|headings?|titles?|layouts?|toolbars?|"
    r"fields?|header[s]?|footer[s]?|bottom|top|left|right|middle|center(?:ed)?|upper|lower|"
    r"background|foreground|small|large|blue|red|green|white|black|"
    r"at|the|its|to|a|an|on|and|with|is|for|in|of|this|that|some|there|are|it|"
    r"under|below|above|has|contains|various)\b"
)
CLEAN = re.compile("[^a-z ]+")


def clean(text):
    return " ".join(CLEAN.sub(" ", text.lower()).split())


def stop():
    if (LOCAL / "STOP").exists() or (ROOT / "STOP").exists():
        raise SystemExit("Stopped")


def identity():
    return sha256(
        (
            SHA
            + corpus.METADATA
            + str(corpus.TYPES)
            + str(corpus.QUANTA)
            + language.WEIGHT
            + language.TOKEN
            + UI.pattern
            + "".join(SOURCES.values())
        ).encode()
    ).hexdigest()


def records():
    if sha256(SOURCE.read_bytes()).hexdigest() != SHA:
        raise ValueError("Wrong description source")
    mapping = defaultdict(set)
    with SOURCE.open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            text = clean(row["summary"])
            if not text:
                continue
            short = " ".join(UI.sub("", text).split())
            if len(short) >= 3:
                mapping[int(row["screenId"])].add((text, short))
    meta = LOCAL / "ui_details.csv"
    if sha256(meta.read_bytes()).hexdigest() != corpus.METADATA:
        raise ValueError("Incorrect application metadata")
    with meta.open(encoding="utf-8-sig", newline="") as f:
        apps = {p["UI Number"]: p["App Package Name"] for p in csv.DictReader(f)}
    excluded = set()
    drawn = set()
    codes = {}
    previous = set()
    vocabulary = {}
    result = {}
    for key, pin in SOURCES.items():
        stop()
        src = DIRECTORY / (key + ".csv")
        if sha256(src.read_bytes()).hexdigest() != pin:
            raise ValueError("Incorrect annotation file")
        added = set()
        rows = []
        with src.open(encoding="utf-8-sig", newline="") as f:
            for r in csv.DictReader(f):
                subject = r["screen_id"]
                app = apps[subject]
                if not app or app in previous:
                    raise ValueError("Shared app")
                boxes, _ = corpus.numeric(r["screen_annotation"])
                if not 3 <= len(boxes) <= CAP or tuple(boxes) in drawn:
                    continue
                drawn.add(tuple(boxes))
                phrases = [p for p in sorted(mapping[int(subject)]) if not set(p) & excluded]
                if not phrases:
                    continue
                if len(phrases) > 5:
                    raise ValueError("Unexpected source")
                idx = []
                for values in phrases:
                    added.update(values)
                    idx.append([vocabulary.setdefault(s, len(vocabulary)) for s in values])
                rows.append((codes.setdefault(app, len(codes)), boxes, idx))
        previous.update(codes)
        excluded.update(added)
        result[key] = rows
    return result, list(vocabulary)


def encode(texts, offset):
    path = CACHE / f"batch-{offset}.npz"
    key = sha256((identity() + "\n" + "\n".join(texts)).encode()).hexdigest()
    if path.exists():
        with np.load(path, allow_pickle=False) as a:
            if a["source"].item() != key:
                raise ValueError("Embedding source changed")
            return a["x"]
    vectors = []
    if not hasattr(encode, "worker"):
        encode.worker = language.encoder()
    tok, sess = encode.worker
    order = np.argsort([len(s) for s in texts], kind="stable")
    for j in range(0, len(texts), 48):
        stop()
        b = [t.ids for t in tok.encode_batch(["query: " + texts[p] for p in order[j : j + 48]])]
        size = max(map(len, b))
        if size > 128:
            raise ValueError("Expected public short summaries")
        ids = np.full((len(b), size), tok.token_to_id("<pad>"), dtype=np.int64)
        valid = np.zeros_like(ids)
        for i, values in enumerate(b):
            ids[i, : len(values)] = values
            valid[i, : len(values)] = 1
        matrix = sess.run(
            None, dict(input_ids=ids, attention_mask=valid, token_type_ids=np.zeros_like(ids))
        )[0]
        z = (matrix * valid[:, :, None]).sum(1) / valid.sum(1, keepdims=True)
        vectors.append(z / np.linalg.norm(z, axis=1, keepdims=True).clip(1e-7))
    x = np.vstack(vectors)[order.argsort()].astype(np.float32)
    if not np.isfinite(x).all():
        raise ValueError("Invalid latent")
    tmp = path.with_suffix(".tmp")
    with tmp.open("wb") as f:
        np.savez_compressed(f, x=x, source=key)
    tmp.replace(path)
    return x


def build(dry):
    CACHE.mkdir(exist_ok=True, parents=True)
    ROWS.mkdir(exist_ok=True, parents=True)
    records_by_group, texts = records()
    print("distinct EN phrases including masked", len(texts), flush=True)
    for name, items in records_by_group.items():
        print(
            name,
            "screens",
            len(items),
            "apps",
            len({v[0] for v in items}),
            "descriptions",
            sum(len(v[-1]) for v in items),
            flush=True,
        )
    if dry:
        return
    batches = []
    start = time.monotonic()
    for i in range(0, len(texts), 3072):
        stop()
        z = encode(texts[i : i + 3072], i)
        batches.append(z)
        if i % 12288 == 0:
            print("encoded", i + len(z), round(time.monotonic() - start, 1), flush=True)
    features = np.vstack(batches)
    for split, items in records_by_group.items():
        stop()
        output = ROWS / f"{split}.npz"
        n = len(items)
        app = np.empty(n, dtype=np.int64)
        rectangles = np.zeros((n, CAP, 5), np.uint8)
        ids = np.full((n, 5, 2), -1, dtype=np.int32)
        for j, (code, rect, keys) in enumerate(items):
            app[j] = code
            rectangles[j, : len(rect)] = rect
            ids[j, : len(keys)] = keys
        valid = ids >= 0
        used = np.unique(ids[valid])
        ids[valid] = np.searchsorted(used, ids[valid])
        doc = dict(x=features[used], ids=ids, app=app, rect=rectangles)
        if output.exists():
            with np.load(output, allow_pickle=False) as old:
                if old["source"].item() != identity() or not all(
                    np.array_equal(old[k], v) for k, v in doc.items()
                ):
                    raise ValueError("Dataset mismatch")
        else:
            tmp = output.with_suffix(".tmp")
            with tmp.open("wb") as f:
                np.savez_compressed(f, source=identity(), **doc)
            tmp.replace(output)
    print("ready", features.shape, flush=True)


def load(part):
    if part not in SOURCES or (part == "test" and not (ROOT / "frozen.json").exists()):
        raise ValueError("Reserved cases")
    with np.load(ROWS / f"{part}.npz", allow_pickle=False) as p:
        if p["source"].item() != identity():
            raise ValueError("Incorrect source")
        return tuple(p[k] for k in ("x", "ids", "app", "rect"))


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--dry", action="store_true")
    with awake(True), threadpool_limits(limits=2):
        build(cli.parse_args().dry)
