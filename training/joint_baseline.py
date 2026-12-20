"""Rebuild the original independent dense network separately inside every fold.

Do not evaluate the current live model on its own training products. Existing
graph likelihoods are deliberately excluded in this first comparison.
"""

from training import joint_energy as joint
from training.joint_energy import pair, np, night, CONTEXT, Path, sha256
from training.choice_calibration import logits
from threadpoolctl import threadpool_limits

ORIGINAL = (769, 827, 1237)
SIZES = np.asarray([len(pair.data.VALUES[k]) for k in CONTEXT])
OUT = joint.OUT / "baseline"


def identity(settings):
    return joint.digest(
        dict(study=settings, seeds=ORIGINAL, scripts=sha256(Path(__file__).read_bytes()).hexdigest())
    )


def path(k, seed):
    return OUT / f"fold-{k}-{seed}.npz"


def train_original():
    OUT.mkdir(exist_ok=True, parents=True)
    pool, groups, hashes = joint.dataset()
    key = identity(joint.config(hashes))
    n = len(CONTEXT)
    for group in range(8):
        train, held = joint.split(pool, groups, group)
        a, b, f = joint.holdout(held, group)
        for seed in ORIGINAL:
            joint.stop()
            dest = path(group, seed)
            if dest.exists():
                with np.load(dest, allow_pickle=False) as old:
                    if old["version"].item() != key or not np.array_equal(f, old["kind"]):
                        raise ValueError("Incorrect fold")
                continue
            w, count = pair.train(train[:, :n], seed, steps=36, width=48, sizes=SIZES)
            net = pair.pack(w, CONTEXT)
            gap = logits(a[:, :n], net, CONTEXT) - logits(b[:, :n], net, CONTEXT)
            tmp = dest.with_suffix(".tmp")
            with tmp.open("wb") as file:
                np.savez_compressed(file, version=key, gaps=gap, kind=f, seen=count)
            tmp.replace(dest)
            print(group, seed, count, pair.evaluate(gap, f)["all"], flush=True)


if __name__ == "__main__":
    with night.awake(True), threadpool_limits(limits=1):
        train_original()
