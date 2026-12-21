"""Issue three reproducible offline ballots using only validated training requests."""
import argparse
import hashlib
import json
import subprocess
import unicodedata
from collections import Counter
from pathlib import Path

if __package__:
    from . import study
else:
    import study

TOKEN = "__TRAIN_BALLOT_PAYLOAD__"
RATERS = ("r1", "r2", "r3")
FIELDS = ("project_id", "goal", "role", "device", "styles", "density", "fast")
ESCAPE = str.maketrans({"<": r"\u003c", ">": r"\u003e", "&": r"\u0026",
                       "\u2028": r"\u2028", "\u2029": r"\u2029"})


def build_template() -> str:
    builder = Path(__file__).with_name("ballot-build.mjs")
    result = subprocess.run(["node", str(builder)], check=True, stdout=subprocess.PIPE)
    return result.stdout.decode("utf-8-sig")


def canonical(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, allow_nan=False,
                      separators=(",", ":"))


def digest(*parts):
    return hashlib.sha256(canonical(parts).encode("utf-8")).hexdigest()


def safe_id(value):
    # Reject spreadsheet formulas even with full-width operators and invisible prefixes.
    text = unicodedata.normalize("NFKC", value)
    study.require(text and text == text.strip() and text[0] not in "=+-@"
                  and text.isprintable() and not any(c in text for c in ',;"'),
                  "평가표 ID에 수식 기호, 제어 문자 또는 CSV 구분 기호가 있습니다")


def no_link(path):
    study.require(not path.is_symlink() and not getattr(path, "is_junction", lambda: False)(),
                  "평가표 경로에 링크를 사용할 수 없습니다")


def public_requests(folder: Path, catalog_path: Path):
    split, train = folder / "split.json", folder / "train.json"
    for path in (folder, split, train, catalog_path):
        no_link(path)
    index = study.split_index(study.read(split))
    rows = study.read(train)
    study.require(isinstance(rows, list) and len(rows) == 16, "훈련 요청은 16개여야 합니다")
    groups = study.candidates(rows, index, "train", study.load_catalog(catalog_path))
    requests = []
    for row in rows:
        pid = row["project_id"]
        # Do not expose group IDs, original ranks, candidate features or other input fields.
        ids = sorted(groups[pid])
        for value in (pid, row["group_id"], *ids):
            safe_id(value)
        request = {key: row[key] for key in FIELDS}
        request.update(action=index[pid]["action"], candidates=ids)
        prompt = row.get("prompt")
        if prompt is not None:
            study.require(isinstance(prompt, str), "prompt는 문자열이어야 합니다")
            if prompt.strip():
                request["prompt"] = prompt
        requests.append(request)
    return sorted(requests, key=lambda req: req["project_id"])


def prepare(folder, catalog_path, template):
    requests = public_requests(Path(folder), Path(catalog_path))
    if template is None:
        template = build_template()
    study.require(template.count(TOKEN) == 1, "HTML 템플릿에 평가표 태그가 정확히 한 개 필요합니다")
    version = digest("train-ballot-v1", template, requests)[:8]
    return version, template, requests


def ballot_version(folder: Path, catalog_path: Path = study.CATALOG, *,
                   template: str | None = None) -> str:
    return prepare(folder, catalog_path, template)[0]


def rotate(values, n):
    pos = n % len(values)
    return values[pos:] + values[:pos]


def payloads(version, requests):
    # A common permutation followed by different shifts prevents equal positions
    # across raters. Advance one more slot for each repeat of the same candidate set.
    sequence = sorted(requests, key=lambda req: digest(version, "request", req["project_id"]))
    seen = Counter()
    ordered = []
    for req in sequence:
        ids = tuple(req["candidates"])
        shuffled = sorted(ids, key=lambda cid: digest(version, ids, cid))
        ordered.append({**req, "candidates": rotate(shuffled, seen[ids])})
        seen[ids] += 1
    for k, rater in enumerate(RATERS):
        rows = [{**req, "candidates": rotate(req["candidates"], 2 * k)}
                for req in rotate(ordered, 5 * k)]
        yield {"version": version, "rater": rater, "requests": rows}


def issue(folder: Path, catalog_path: Path = study.CATALOG, *,
          template: str | None = None) -> list[Path]:
    version, html, requests = prepare(folder, catalog_path, template)
    directory = Path(folder) / "ballots"
    no_link(directory)
    outputs = {}
    for payload in payloads(version, requests):
        path = directory / f"train-{version}-{payload['rater']}.html"
        no_link(path)
        encoded = canonical(payload).translate(ESCAPE)
        outputs[path] = html.replace(TOKEN, encoded).encode("utf-8")

    # Preflight all three paths before creating any missing siblings.
    missing = []
    for path, content in outputs.items():
        if not path.exists():
            missing.append(path)
        elif path.read_bytes() != content:
            raise FileExistsError(f"{path.name} 내용이 다릅니다. 기존 파일을 유지했습니다")
    directory.mkdir(exist_ok=True)
    for path in missing:
        with path.open("xb") as stream:
            stream.write(outputs[path])
    return list(outputs)


def main():
    parser = argparse.ArgumentParser(description="훈련 후보 독립 평가표 3부 발급")
    parser.add_argument("folder", type=Path)
    args = parser.parse_args()
    try:
        paths = issue(args.folder)
    except (KeyError, TypeError, ValueError, OSError, subprocess.CalledProcessError) as exc:
        parser.error(str(exc))
    for path in paths:
        print(path)


if __name__ == "__main__":
    main()
