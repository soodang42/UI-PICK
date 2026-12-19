"""Separate GitHub identities for interactive login and scheduled model updates."""
from http.client import HTTPSConnection
import json
import re
from threading import Lock
from time import monotonic

_HOST = "token.actions.githubusercontent.com"
_ISSUER = "https://" + _HOST
_REPO = "soodang42/UI-PICK"
_REF = "refs/heads/main"
_WORKFLOW = f"{_REPO}/.github/workflows/team-login.yml@{_REF}"
_SUBJECTS = {
    f"repo:{_REPO}:ref:{_REF}",
    f"repo:soodang42@221828961/UI-PICK@1500436699:ref:{_REF}",
}
_ACTORS = {"221828961", "250484973", "244237103"}
_REQUIRED = {
    "repository": _REPO,
    "repository_visibility": "private",
    "event_name": "workflow_dispatch",
    "ref": _REF,
    "workflow_ref": _WORKFLOW,
    "runner_environment": "github-hosted",
}

# Cache only GitHub public keys, never user assertions or verification results.
_TTL = 300
_RETRY = 20
_LOCK = Lock()
_keys = {}
_expires = _retry_at = 0.0


def _fetch_keys():
    from jwt import PyJWK

    # Fixed HTTPS origin, OS trust store, no redirects, no user-defined URL or headers.
    connection = HTTPSConnection(_HOST, timeout=3)
    try:
        connection.request("GET", "/.well-known/jwks", headers={"Accept": "application/json"})
        with connection.getresponse() as response:
            if response.status != 200:
                return {}
            raw = response.read(262145)
            if len(raw) > 262144:
                return {}
    finally:
        connection.close()

    keys = {}
    for entry in json.loads(raw)["keys"]:
        if (entry.get("kty") != "RSA" or entry.get("use", "sig") != "sig"
                or entry.get("alg", "RS256") != "RS256"):
            continue
        kid = entry["kid"]
        if not isinstance(kid, str) or not kid or kid in keys:
            return {}
        keys[kid] = PyJWK.from_dict(entry, algorithm="RS256").key
    return keys


def _key(kid):
    global _keys, _expires, _retry_at
    with _LOCK:
        now = monotonic()
        if now < _expires and kid in _keys:
            return _keys[kid]
        # Bound refreshes for unknown kids, key rotations and temporary outages.
        if now < _retry_at:
            return None
        _retry_at = now + _RETRY
        _keys = _fetch_keys()
        _expires = now + _TTL
        return _keys.get(kid)


def verify(token: str, audience: str) -> str | None:
    return _check(token, audience, learning=False)


def training_run(token: str, audience: str) -> int | None:
    return _check(token, audience, learning=True)


def _check(token, audience, *, learning):
    try:
        if (not isinstance(audience, str) or not audience.strip()
                or not isinstance(token, str) or len(token) > 16384
                or not re.fullmatch(r"[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+", token)):
            return None
        import jwt

        header = jwt.get_unverified_header(token)
        if (header.get("alg") != "RS256" or header.get("typ", "JWT") != "JWT"
                or any(k in header for k in ("jku", "jwk", "x5u", "crit"))):
            return None
        kid = header.get("kid")
        if not isinstance(kid, str) or not 1 <= len(kid) <= 256:
            return None
        key = _key(kid)
        if key is None:
            return None
        claims = jwt.decode(
            token, key, algorithms=["RS256"], issuer=_ISSUER, audience=audience,
            options={"strict_aud": True, "require": ["iss", "sub", "aud", "exp", "nbf", "iat"],
                     "verify_exp": True, "verify_nbf": True, "verify_iat": True},
        )
        expected = _REQUIRED
        if learning:
            if claims.get("event_name") not in ("workflow_dispatch", "schedule"):
                return None
            expected = dict(_REQUIRED, event_name=claims["event_name"],
                            workflow_ref=f"{_REPO}/.github/workflows/design-learning.yml@{_REF}")
        if (claims["iss"] != _ISSUER or claims["aud"] != audience or claims["sub"] not in _SUBJECTS
                or any(type(claims[k]) is not int for k in ("iat", "nbf", "exp"))
                or any(claims.get(k) != v for k, v in expected.items())
                or str(claims.get("repository_id")) != "1500436699"
                or str(claims.get("repository_owner_id")) != "221828961"
                or claims.get("repository_owner", "soodang42") != "soodang42"
                or claims.get("job_workflow_ref", expected["workflow_ref"]) != expected["workflow_ref"]):
            return None
        actor = str(claims.get("actor_id"))
        if actor not in _ACTORS:
            return None
        if learning:
            run = str(claims.get("run_id", ""))
            return int(run) if re.fullmatch("[1-9][0-9]{0,17}", run) else None
        return actor
    except Exception:
        # Invalid assertions, missing optional dependencies and provider failures deny login.
        return None
