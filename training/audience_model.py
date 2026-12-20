"""Estimate whether new alternatives appeal to different first-time viewers.

Keep the existing mean-quality model common to every arm. Learn dependence
between styles using a small Gaussian random-coefficient model. Integrating
out person effects means new viewers provide no data at inference.
"""

from training import audience_data as data
from training.audience_data import np, web, stop
from training.sequence_fit import torch
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.linear_model import Ridge
from sklearn.ensemble import GradientBoostingRegressor
from scipy.special import ndtr
from scipy.special import roots_legendre

DIM = 16
RANK = 3
SEEDS = (431, 1087, 1801)
POLICIES = ("mean", "spread", "uncorrelated", "permuted", "personal")


def means(ds, mask):
    pages = np.flatnonzero(mask.any(1))
    return pages, np.where(mask, ds.scores, 0).sum(1) / mask.sum(1).clip(min=1)


def predict(ds, learn, partial, valid):
    # The same tuning grid and learner as the production mean model, refit
    # on all available training records, excluding the outer panels.
    it, t = means(ds, partial)
    iv, v = means(ds, valid)
    model, _ = web.fit(ds.x, np.where(valid.any(1), v, t), it, iv)
    ix, y = means(ds, learn)
    scaler = StandardScaler().fit(ds.x[ix])
    scaled = scaler.transform(ds.x)
    ridge = Ridge(alpha=model["alpha"]).fit(scaled[ix], y[ix])
    tree = GradientBoostingRegressor(
        max_depth=model["depth"],
        n_estimators=len(model["trees"]) or 1,
        min_samples_leaf=10,
        learning_rate=0.07,
        random_state=web.SEED,
    )
    tree.fit(ds.x[ix], y[ix])
    amount = model["blend"]
    mu = (1.0 - amount) * ridge.predict(scaled) + amount * tree.predict(ds.x)
    low = PCA(n_components=DIM, svd_solver="full", whiten=True).fit(scaled[ix])
    z = np.clip(low.transform(scaled), -3, 3)
    return mu, z


def statistics(ds, learn, mu, z, shuffle):
    rows = []
    rng = np.random.default_rng(3199)
    for viewer in np.flatnonzero(learn.any(0)):
        stats = np.zeros((DIM + 1, DIM + 1))
        n = 0
        for src in np.unique(ds.sources):
            sel = np.flatnonzero(learn[:, viewer] & (ds.sources == src))
            if len(sel) < 2:
                continue
            residual = ds.scores[sel, viewer] - mu[sel]
            if shuffle:
                rng.shuffle(residual)
            joint = np.c_[z[sel], residual]
            joint -= joint.mean(0)
            stats += joint.T @ joint
            n += len(sel) - 1
        if n:
            rows.append((stats, n))
    xtx = torch.from_numpy(np.stack([s for s, _ in rows]))
    return xtx[:, :-1, :-1], xtx[:, :-1, -1:], xtx[:, -1, -1], sum(n for _, n in rows)


def estimate(stats, seed):
    # Restricted likelihood for y = centered X W u + noise. u ~ N(0,I).
    # Only anonymous sufficient statistics exist during the fit.
    xx, xy, yy, n = stats
    rng = torch.Generator().manual_seed(seed)
    w = (torch.randn(DIM, RANK, dtype=xx.dtype, generator=rng) * 0.015).requires_grad_()
    raw = (yy.sum() / n).log().detach().requires_grad_()
    opt = torch.optim.LBFGS(
        [w, raw], lr=0.75, max_iter=120, line_search_fn="strong_wolfe", tolerance_change=1.0e-8
    )

    def objective():
        stop()
        opt.zero_grad(set_to_none=True)
        var = raw.exp()
        matrix = torch.eye(RANK, dtype=xx.dtype) + w.T @ xx @ w / var
        rhs = w.T @ xy
        chol = torch.linalg.cholesky(matrix)
        logdet = chol.diagonal(dim1=-1, dim2=-2).log().sum() * 2
        q = yy.sum() / var - (rhs * torch.cholesky_solve(rhs, chol)).sum() / var.square()
        loss = 0.5 * (logdet + n * raw + q + w.square().sum() / 0.06**2)
        loss.backward()
        return loss

    opt.step(objective)
    return float(objective().detach()), w.detach().numpy().copy(), float(raw.exp().detach())


def fit(ds, learn, partial, valid):
    mu, z = predict(ds, learn, partial, valid)
    results = {}
    for key, shuffle in (("personal", False), ("permuted", True)):
        stats = statistics(ds, learn, mu, z, shuffle)
        loss, w, var = min((estimate(stats, s) for s in SEEDS), key=lambda t: t[0])
        if not np.isfinite(loss) or var <= 0:
            raise ValueError("Unstable taste covariance")
        results[key] = (z @ w, var)
    return mu, z, results


def phi(x):
    return np.exp(-x * x / 2) / np.sqrt(2 * np.pi)


def pair(mu, cov):
    # E max(X,Y), allowing a correlated bivariate Gaussian.
    gap = mu[..., 0] - mu[..., 1]
    sigma = np.sqrt(cov[..., 0, 0] + cov[..., 1, 1] - 2 * cov[..., 0, 1])
    d = gap / sigma
    return mu[..., 1] + gap * ndtr(d) + sigma * phi(d)


NODES, WEIGHTS = roots_legendre(12)


def bivariate(a, b, r):
    # Integrate the bivariate normal density at (a,b) along correlation.
    # The constant positive observation noise keeps each pair nonsingular.
    theta = np.arcsin(r.clip(-1, 1)) / 2
    total = 0
    for x, w in zip(NODES, WEIGHTS, strict=True):
        t = theta * (1 + x)
        total += w * np.exp(-(a * a + b * b - 2 * a * b * np.sin(t)) / (2 * np.cos(t) ** 2))
    return ndtr(a) * ndtr(b) + total * theta / (2 * np.pi)


def triple(mu, cov):
    result = 0
    for i in range(3):
        j, k = (i + 1) % 3, (i + 2) % 3

        def scale(t):
            return np.sqrt(cov[..., i, i] + cov[..., t, t] - 2 * cov[..., i, t])

        s1, s2 = scale(j), scale(k)
        rho = ((cov[..., i, i] - cov[..., i, j] - cov[..., i, k] + cov[..., j, k]) / (s1 * s2)).clip(
            -0.999999, 0.999999
        )
        a, b = (mu[..., i] - mu[..., j]) / s1, (mu[..., i] - mu[..., k]) / s2
        result += mu[..., i] * bivariate(a, b, rho)
        # Combining both directed terms gives one density contribution
        # per unordered pair. The three cyclic choices visit each one once.
        result += s1 * phi(a) * ndtr((b - rho * a) / np.sqrt(1 - rho * rho))
    return result


def select(inputs, rows, count, mode):
    if mode not in POLICIES or count not in (2, 3) or rows.shape[1] < count:
        raise ValueError("Unknown policy")
    mu, z, results = inputs
    y = mu[rows]
    if mode == "mean":
        return np.argsort(-y, axis=1, kind="stable")[:, :count]
    choices = [y.argmax(1)]
    ids = np.arange(len(rows))
    while len(choices) < count:
        stack = np.stack(choices, 1)
        if mode == "spread":
            nearest = np.minimum.reduce(
                [
                    np.linalg.norm(z[rows] - z[rows[ids, i]][:, None, :], axis=-1) / np.sqrt(2 * DIM)
                    for i in choices
                ]
            )
            value = y + 0.2 * nearest
        else:
            slopes, var = results["permuted" if mode == "permuted" else "personal"]
            prior = np.broadcast_to(rows[ids[:, None], stack][:, None, :], (*rows.shape, len(choices)))
            pool = np.concatenate((prior, rows[..., None]), axis=-1)
            design = slopes[pool]
            cov = design @ design.swapaxes(-1, -2)
            eye = np.eye(pool.shape[-1])
            if mode == "uncorrelated":
                cov *= eye
            cov += eye * var
            value = (pair if len(choices) == 1 else triple)(mu[pool], cov)
        if not np.isfinite(value).all():
            raise ValueError("Invalid expectation")
        value[ids[:, None], stack] = -np.inf
        choices.append(value.argmax(1))
    return np.stack(choices, 1)
