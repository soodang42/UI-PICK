"""Offline E5 intent and art learning. Only nonpersonal, authored source briefs."""

from training.visual_encoder import ort, np, LOCAL, ROOT
from training import brief_challenger as char
from hashlib import sha256
import sys
import json
import os

os.environ["TOKENIZERS_PARALLELISM"] = "false"
sys.path.insert(0, str(ROOT / ".local/language-deps"))
from tokenizers import Tokenizer
from sklearn.model_selection import LeaveOneGroupOut, GroupKFold
from scipy.special import softmax

MODEL = LOCAL / "e5-model_qint8_avx512_vnni.onnx"
TOKENIZER = LOCAL / "e5-tokenizer.json"
WEIGHT = "dd476dd0c2514e9b9be83aeb3853fac0763e0bdf4a71645407587d77c48a2d88"
TOKEN = "0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39"


def encoder():
    for path, value in ((MODEL, WEIGHT), (TOKENIZER, TOKEN)):
        if sha256(path.read_bytes()).hexdigest() != value:
            raise ValueError("Incorrect text model")
    tok = Tokenizer.from_file(str(TOKENIZER))
    if not hasattr(tok, "encode"):
        tok = tok.compile()
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 3
    opts.inter_op_num_threads = 1
    opts.add_session_config_entry("session.intra_op.allow_spinning", "0")
    session = ort.InferenceSession(str(MODEL), sess_options=opts, providers=["CPUExecutionProvider"])
    return tok, session


def embed(texts, storage):
    cache = LOCAL / f"embedding-{storage}.npz"
    key = sha256(json.dumps(texts, ensure_ascii=False).encode()).hexdigest()
    if cache.exists():
        with np.load(cache, allow_pickle=False) as archive:
            if archive["hash"].item() != key or archive["model"].item() != WEIGHT:
                raise ValueError("Data or encoder changed")
            return archive["x"]
    tok, sess = encoder()
    vectors = []
    for i in range(0, len(texts), 16):
        batch = [t.ids for t in tok.encode_batch(["query: " + s for s in texts[i : i + 16]])]
        size = max(map(len, batch))
        if size > 512:
            raise ValueError("Use a separate long-form experiment")
        ids = np.full((len(batch), size), tok.token_to_id("<pad>"), dtype=np.int64)
        attention = np.zeros_like(ids)
        for j, b in enumerate(batch):
            ids[j, : len(b)] = b
            attention[j, : len(b)] = 1
        z = sess.run(
            None, dict(input_ids=ids, attention_mask=attention, token_type_ids=np.zeros_like(ids))
        )[0]
        out = (z * attention[:, :, None]).sum(axis=1) / attention.sum(axis=1, keepdims=True)
        vectors.append(out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1.0e-8))
    x = np.vstack(vectors)
    if not np.all(np.isfinite(x)):
        raise ValueError("Bad embedding")
    np.savez_compressed(cache, x=x, hash=key, model=WEIGHT)
    return x


def fit(x, labels, tr, penalty):
    center = x[tr].mean(axis=0)
    r = x[tr] - center
    r /= np.linalg.norm(r, axis=1, keepdims=True).clip(1.0e-8)
    coef = np.linalg.solve(r.T @ r + penalty * np.eye(r.shape[1]), r.T)
    mean = labels[tr].mean(0)
    return center, mean, coef @ (labels[tr] - mean)


def predict(x, model):
    center, mean, w = model
    z = x - center
    return (z / np.linalg.norm(z, axis=1, keepdims=True).clip(1.0e-8)) @ w + mean


def tune(x, labels, train, groups):
    y = labels.reshape(len(x), -1)
    best = np.full(labels.shape[1], np.inf)
    choices = [None] * len(best)
    for p in (0.25, 1.0, 4.0):
        scores = np.zeros_like(labels)
        for a, b in GroupKFold(4).split(train, groups=groups[train]):
            u, v = train[a], train[b]
            scores[v] = predict(x[v], fit(x, y, u, p)).reshape(len(v), -1, 6)
        for t in (1.0, 2.0, 4.0, 8.0, 16.0, 32.0):
            probs = softmax(scores[train] * t, axis=2)
            loss = -(np.log(probs.clip(1e-10)) * labels[train]).sum(2).mean(0)
            for k in np.where(loss < best)[0]:
                choices[k] = p, t
                best[k] = loss[k]
    columns = [fit(x, labels[:, k], train, p) for k, (p, t) in enumerate(choices)]
    return [(c, m * t, w * t) for (p, t), (c, m, w) in zip(choices, columns)]


def predict_all(x, models):
    return np.stack([softmax(predict(x, m), axis=1) for m in models], axis=1)


def read_labels(rows):
    return np.stack([np.eye(6)[v] for v in char.labels(rows).values()], axis=1)


def summary(true, p):
    name = list(char.LABELS)
    winner = p.argmax(2) == true.argmax(2)
    loss = -(true * np.log(p.clip(1e-12))).sum(2)
    return {
        k: dict(hits=int(winner[:, i].sum()), n=len(true), loss=float(round(loss[:, i].mean(), 5)))
        for i, k in enumerate(name)
    }


def run():
    rows, src = char.dataset()
    x = embed([r[0] for r in rows], "korean-336")
    y = read_labels(rows)
    proposed = np.zeros_like(y)
    baseline = np.zeros_like(y)
    for train, val in LeaveOneGroupOut().split(x, groups=src):
        models = tune(x, y, train, src)
        proposed[val] = predict_all(x[val], models)
        comparison = char.predict(char.fit([rows[i] for i in train]), [rows[i][0] for i in val])
        baseline[val] = np.stack([comparison[k] for k in char.LABELS], axis=1)
    metrics = {
        key: summary(y, p)
        for key, p in (
            ("char", baseline),
            ("semantic", proposed),
            ("blend", 0.5 * baseline + 0.5 * proposed),
        )
    }
    models = tune(x, y, np.arange(len(rows)), src)
    np.savez_compressed(
        LOCAL / "language-heads.npz",
        center=models[0][0],
        bias=np.stack([m[1] for m in models]),
        weights=np.stack([m[2] for m in models]),
        encoder=WEIGHT,
    )
    # Development archive used by earlier experiments; not a fresh blind audit.
    extra = char.night.sources()[1][1][0]
    dev = embed([r[0] for r in extra], "korean-dev")
    metrics["semanticDev"] = summary(read_labels(extra), predict_all(dev, models))
    print(json.dumps(metrics))
    (LOCAL / "semantic-metrics.json").write_text(json.dumps(metrics), encoding="utf8")


if __name__ == "__main__":
    run()
