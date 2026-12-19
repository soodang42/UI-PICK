"""Offline OIDC checks. All tokens and public keys are local test fixtures."""
from io import BytesIO
import json
from time import time
import unittest
from unittest.mock import patch

from server import github_identity as identity

try:
    import jwt
    from cryptography.hazmat.primitives.asymmetric import rsa
except ImportError:
    jwt = None


@unittest.skipUnless(jwt and hasattr(jwt, "PyJWK"), "Requires PyJWT[crypto]")
class IdentityTests(unittest.TestCase):
    audience = "test-audience"

    @classmethod
    def setUpClass(cls):
        cls.key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        cls.other = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        cls.jwk = dict(json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(cls.key.public_key())),
                       alg="RS256", use="sig", kid="unit")

    def setUp(self):
        now = int(time())
        self.claims = dict(
            iss="https://token.actions.githubusercontent.com", aud=self.audience,
            sub="repo:soodang42@221828961/UI-PICK@1500436699:ref:refs/heads/main",
            nbf=now-10, iat=now-10, exp=now+120,
            repository="soodang42/UI-PICK", repository_id="1500436699",
            repository_owner_id="221828961", repository_owner="soodang42",
            repository_visibility="private", ref="refs/heads/main",
            event_name="workflow_dispatch", actor_id="221828961", runner_environment="github-hosted",
            workflow_ref="soodang42/UI-PICK/.github/workflows/team-login.yml@refs/heads/main",
        )
        state = patch.multiple(identity, _keys={}, _expires=0, _retry_at=0)
        state.start()
        self.addCleanup(state.stop)
        transport = patch.object(identity, "HTTPSConnection")
        self.connection = transport.start()
        self.addCleanup(transport.stop)
        self.reply([self.jwk])

    def reply(self, keys, status=200):
        def respond():
            body = BytesIO(json.dumps({"keys": keys}).encode())
            body.status = status
            return body
        self.connection.return_value.getresponse.side_effect = respond

    def make(self, key=None, kid="unit", **fields):
        return jwt.encode({**self.claims, **fields}, key or self.key,
                          algorithm="RS256", headers={"kid": kid})

    def check(self, **fields):
        return identity.verify(self.make(**fields), self.audience)

    def test_hosted_dispatch_and_immutable_subject(self):
        for actor in ("221828961", "250484973", "244237103"):
            self.assertEqual(self.check(actor_id=actor), actor)
        self.assertEqual(self.check(sub="repo:soodang42/UI-PICK:ref:refs/heads/main",
                                    job_workflow_ref=self.claims["workflow_ref"]), "221828961")
        self.connection.assert_called_once_with("token.actions.githubusercontent.com", timeout=3)
        self.connection.return_value.request.assert_called_once_with(
            "GET", "/.well-known/jwks", headers={"Accept": "application/json"})

    def test_training_cannot_log_in_and_login_cannot_deploy(self):
        learning = "soodang42/UI-PICK/.github/workflows/design-learning.yml@refs/heads/main"
        self.assertIsNone(identity.training_run(self.make(run_id="123"), self.audience))
        for event in ("schedule", "workflow_dispatch"):
            token = self.make(workflow_ref=learning, run_id="123", event_name=event)
            self.assertIsNone(identity.verify(token, self.audience))
            self.assertEqual(identity.training_run(token, self.audience), 123)
            self.assertIsNone(identity.training_run(token, "other-model"))
        for change in (dict(event_name="push"), dict(event_name="pull_request"),
                       dict(actor_id="3"), dict(ref="refs/heads/lookalike"), dict(run_id="0")):
            claims = dict(workflow_ref=learning, run_id="123")
            claims.update(change)
            self.assertIsNone(identity.training_run(self.make(**claims), self.audience))

    def test_missing_claims(self):
        for name in set(self.claims)-{"repository_owner"}:
            with self.subTest(name=name):
                value = self.claims.pop(name)
                self.assertIsNone(self.check())
                self.claims[name] = value

    def test_wrong_context(self):
        wrong = dict(repository="elsewhere/UI-PICK", repository_id="2", repository_owner_id="3",
                     repository_owner="elsewhere", actor_id="4", event_name="push",
                     repository_visibility="public", runner_environment="self-hosted",
                     ref="refs/heads/feature", workflow_ref="different", job_workflow_ref="different",
                     sub="repo:soodang42/UI-PICK:pull_request", iss="https://example.invalid",
                     aud="other", exp=int(time())-5, iat=int(time())+100, nbf=int(time())+100)
        for name, value in wrong.items():
            with self.subTest(name=name):
                self.assertIsNone(self.check(**{name: value}))
        self.assertIsNone(self.check(aud=[self.audience]))
        self.assertIsNone(self.check(exp=str(int(time())+60)))
        self.assertIsNone(identity.verify(self.make(), ""))
        self.assertIsNone(identity.verify(self.make(key=self.other), self.audience))

    def test_reject_before_network(self):
        hs = jwt.encode(self.claims, b"a"*32, algorithm="HS256", headers={"kid": "unit"})
        for token in (None, "", "invalid", "x"*16385, hs):
            self.assertIsNone(identity.verify(token, self.audience))
        self.connection.assert_not_called()

    def test_expiry_outage_and_rotation(self):
        with patch.object(identity, "monotonic", return_value=100) as clock:
            self.assertEqual(self.check(), "221828961")
            for i in range(15):
                self.assertIsNone(self.check(kid=str(i)))
            self.assertEqual(self.connection.call_count, 1)
            clock.return_value += identity._RETRY + 1
            self.reply([dict(self.jwk, kid="new")])
            self.assertEqual(self.check(kid="new"), "221828961")
            self.assertIsNone(self.check())
            clock.return_value += identity._TTL + 1
            self.connection.side_effect = TimeoutError()
            self.assertIsNone(self.check(kid="new"))
            self.assertIsNone(self.check(kid="new"))
            self.assertEqual(self.connection.call_count, 3)

    def test_no_redirects_or_ambiguous_signing_keys(self):
        with patch.object(identity, "monotonic", return_value=100) as clock:
            for status,keys in ((302,[self.jwk]), (200,[self.jwk,self.jwk]),
                                (200,[dict(self.jwk,use="enc")]), (200,[])):
                self.reply(keys,status)
                self.assertIsNone(self.check())
                clock.return_value += identity._RETRY+1
