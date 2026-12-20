"""Fixed inventory and uniqueness constraints are deterministic, never AI scores.

Fit a real-vs-sampled prior only on training alternatives, then look for improved
coverage of other placement properties within the uniqueness-matched subset.
"""

from training import arrangement_quality as relation
from training.arrangement_quality import np, corpus, fit, ROOT, HistGradientBoostingClassifier
from training.sequence_audit import appraisal
from threadpoolctl import threadpool_limits
import json


def ranker(features):
    n, steps, d = features.shape
    y = np.zeros((n, steps))
    y[:, 0] = 1
    # Use independent train statistics. Only the training corpus supplies
    # relation features and source labels for fitting this predictor.
    from sklearn.preprocessing import StandardScaler

    scale = StandardScaler().fit(features.reshape(-1, d).astype(float))

    def convert(z):
        return scale.transform(z.reshape(-1, d).astype(float)).clip(-5.0, 5.0)

    model = HistGradientBoostingClassifier(
        max_iter=100,
        learning_rate=0.068,
        max_leaf_nodes=9,
        l2_regularization=3.0,
        random_state=730,
        early_stopping=False,
    )
    model.fit(convert(features), y.ravel(), sample_weight=np.where(y.ravel() > 0, steps - 1, 1.0))

    def predict(z):
        return model.decision_function(convert(z)).reshape(*z.shape[:2])

    return predict


def compare(metrics, scores, groups):
    real = metrics[:, 0]
    generated = metrics[:, 1:]
    keep = generated[:, :, 0] == 0
    ok = keep.any(axis=1)
    if not ok.any():
        raise ValueError("No complete alternatives")
    viable = generated[ok]
    eligible = keep[ok]
    gen = scores[ok]
    total = eligible.sum(1)
    average = (viable * eligible[..., None]).sum(1) / total[:, None]
    ranked = np.argmax(np.where(eligible, gen, -np.inf), axis=1)
    proposed = viable[np.arange(len(ranked)), ranked]
    if proposed[:, 0].any():
        raise ValueError("Duplicate passed constraint")
    delta = average[:, 1] - proposed[:, 1]
    a = np.abs(average[:, 2] - real[ok, 2])
    b = np.abs(proposed[:, 2] - real[ok, 2])
    return dict(
        n=len(keep),
        eligible=int(ok.sum()),
        unresolved=int((~ok).sum()),
        uniqueOptions=round(float(keep.mean()), 6),
        reference=real[ok].mean(0).round(6).tolist(),
        random=generated[ok].mean((0, 1)).round(6).tolist(),
        guardOnly=average.mean(0).round(6).tolist(),
        guardAndLearned=proposed.mean(0).round(6).tolist(),
        partialGain95=appraisal(delta, groups[ok]),
        alignmentErrorGain95=appraisal(a - b, groups[ok]),
    )


def experiments(raw):
    train, x, _ = relation.matrix(raw, 0)
    held, z, geometry = relation.matrix(raw, 1)
    groups = raw[-1]
    if set(groups[train]) & set(groups[held]):
        raise ValueError("Shared groups")
    with threadpool_limits(limits=2):
        score = ranker(x)(z[:, 1:, :])
    report = {}
    for k in (1, 2, 3, 4):
        # Equal contribution from the relative and absolute models.
        slots = np.r_[0:k, 4 : 4 + k]
        report[str(2 * k)] = compare(geometry[:, np.r_[0, 1 + slots]], score[:, slots], groups[held])
    return report


if __name__ == "__main__":
    with fit.awake(True):
        results = experiments(corpus.read())
        fit.write(results, ROOT / "guard-study.json")
        print(json.dumps(results["8"]))
