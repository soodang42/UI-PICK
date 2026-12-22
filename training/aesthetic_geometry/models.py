"""Fixed candidate grid and portable predictions. Fits only use the passed training rows."""
import numpy as np
from sklearn.ensemble import ExtraTreesRegressor, GradientBoostingRegressor
from sklearn.linear_model import Ridge
from training.web_appeal import pack_tree
from .features import prior

SEED = 2291


def grid(study):
    baseline = (["base/kernel/" + str(a) for a in (.2, 1, 4, 16)]
                if study == "visual" else ["base/mobile/5000"])
    candidates = [f"{view}/{method}" for view in ("derived", "full")
                  for method in ("ridge/0.25", "ridge/1", "ridge/4", "ridge/16", "boost", "trees")]
    return {"previous": baseline, "candidate": candidates}


def transform(model, x):
    z = np.clip((x - model["center"]) / model["scale"], -model["clip"], model["clip"])
    if "origin" in model:
        z -= model["origin"]
        z /= np.maximum(np.linalg.norm(z, axis=1, keepdims=True), 1e-7)
    return z


def fit(key, x, y):
    _, method, *args = key.split("/")
    if method == "mobile":
        return dict(clip=4, **prior.fit(x, y, 5000))
    if method in ("kernel", "ridge"):
        # Unit-norm primal ridge is the earlier linear kernel in feature space.
        kernel = method == "kernel"
        model = dict(clip=3 if kernel else 4, center=x.mean(0).tolist(),
                     scale=np.maximum(x.std(0), 1e-5).tolist())
        if kernel:
            model["origin"] = transform(model, x).mean(0).tolist()
        strength = float(args[0]) * (1 if kernel else len(y))
        reg = Ridge(alpha=strength, solver="cholesky", fit_intercept=not kernel)
        reg.fit(transform(model, x), y - y.mean())
        return dict(**model, weights=reg.coef_.tolist(), bias=float(y.mean() + reg.intercept_))
    if method == "boost":
        reg = GradientBoostingRegressor(n_estimators=48, max_depth=2, min_samples_leaf=.08,
                                       learning_rate=.035, random_state=SEED).fit(x, y)
        bias, weight, trees = reg.init_.constant_[0, 0], .035, reg.estimators_[:, 0]
    elif method == "trees":
        reg = ExtraTreesRegressor(n_estimators=64, max_depth=3, max_features=.5,
                                  min_samples_leaf=.05, random_state=SEED, n_jobs=1).fit(x, y)
        bias, weight, trees = 0., 1/64, reg.estimators_
    else:
        raise ValueError(key)
    model = dict(bias=float(bias), trees=[pack_tree(t, weight) for t in trees])
    np.testing.assert_allclose(predict(model, x), reg.predict(x), rtol=0, atol=1e-10)
    return model


def predict(model, x):
    if "weights" in model:
        return transform(model, x) @ model["weights"] + model["bias"]
    z = np.full(len(x), model["bias"])
    values = x.astype("f").astype(float)

    def visit(tree, i, rows):
        feature, value, *child = tree[i]
        if feature < 0:
            z[rows] += value
        else:
            left = values[rows, feature] <= value
            visit(tree, child[0], rows[left])
            visit(tree, child[1], rows[~left])

    for nodes in model["trees"]:
        visit(nodes, 0, np.arange(len(x)))
    return z


def inputs(study, base, derived):
    labels, more = derived
    original = prior.NAMES if study == "boxes" else [f"visualFeatures[{i}]" for i in range(68)]
    names = {"base": original, "derived": labels, "full": original + labels}
    return names, {"base": base, "derived": more, "full": np.column_stack((base, more))}


def development(study, matrices, y, fold):
    """Nested 5x4 CV. Each three-fold fit can score both held-out folds independently."""
    options = grid(study)
    result = {"mean": np.zeros(len(y))}
    choices = {}
    parts = np.arange(5)
    assert np.array_equal(np.unique(fold), parts)
    for family, keys in options.items():
        z = np.empty((len(y), len(keys)))
        inner = np.full((5, len(y), len(keys)), np.nan)
        for j, key in enumerate(keys):
            x = matrices[key.split("/")[0]]
            for outer in parts:
                test = fold == outer
                result["mean"][test] = y[~test].mean()
                z[test, j] = predict(fit(key, x[~test], y[~test]), x[test])
                for val in range(outer):
                    train = ~test & (fold != val)
                    reg = fit(key, x[train], y[train])
                    inner[outer, fold == val, j] = predict(reg, x[fold == val])
                    inner[val, test, j] = predict(reg, x[test])

        def best(pred, rows):
            loss = ((pred[rows] - y[rows, None])**2).mean(0)
            if not np.isfinite(loss).all():
                raise ValueError("Missing out-of-fold prediction")
            return int(loss.argmin())

        selected = [best(inner[i], fold != i) for i in parts]
        result[family] = z[np.arange(len(y)), np.array(selected)[fold]]
        chosen = keys[best(z, slice(None))]
        choices[family] = dict(key=chosen, outer=[keys[i] for i in selected],
                               model=fit(chosen, matrices[chosen.split("/")[0]], y))
    return result, dict(mean=float(y.mean()), **choices)


def holdout(matrices, frozen):
    result = {"mean": np.full(len(matrices["base"]), frozen["mean"])}
    for name in ("previous", "candidate"):
        model = frozen[name]
        result[name] = predict(model["model"], matrices[model["key"].split("/")[0]])
    return result
