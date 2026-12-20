"""Offline first-use planning, deployment gates, and request-bound workflow proofs."""
from copy import deepcopy
from hashlib import sha256
import json
from time import time
import unittest
from unittest.mock import Mock, patch

from fastapi.testclient import TestClient
from server import design_learning as learning, github_identity, learning_store as store
from server.composition import prompt
from server.tests.test_critique import plan
from server.tests.test_overview import brief

try:
    import jwt
    from cryptography.hazmat.primitives.asymmetric import rsa
    from cryptography.fernet import Fernet
except ImportError:
    jwt = None


def candidate(models):
    """A synthetic newer numeric fixture, never written to the deployment."""
    result = deepcopy(models)
    palette = result["palette"]
    palette["version"] = "5.99999.99999"
    palette["sha512"] = "b"*128
    palette["weights"][0][0] = .15
    palette["metrics"]["rmse"] *= .99
    return result


class LearningTests(unittest.TestCase):
    def test_first_plan_and_home_without_hearts(self):
        for surface in ("app", "web", "both"):
            for prepare in (plan, brief):
                with self.subTest(surface=surface, phase=prepare.__name__):
                    req = prepare(surface=surface, text="관측 자료를 비교하고 기록을 작성해요. 밝은 바탕, 강조색 #3178EF")
                    instructions, raw, _ = prompt(req)
                    payload = json.loads(raw)
                    self.assertNotIn("taste", payload)
                    self.assertIn("designStudy", instructions)
                    self.assertIn("비교 장면", payload["designStudy"]["composition"])
                    self.assertIn("#3178EF", payload["designStudy"]["colorRoles"])
                    self.assertTrue(payload["review"])
                    self.assertEqual("webLighting" in payload, surface == "web")
                    self.assertNotIn("weights", raw)
                    self.assertNotIn("sha512", raw)

    def test_detail_respects_home_and_uses_local_goal(self):
        req = brief(offset=2, continuity="home #ffffff")
        req.outline.screens[2].goal = "신규 데이터 입력"
        study = json.loads(prompt(req)[1])["designStudy"]
        self.assertIn("입력 장면", study["composition"])
        self.assertNotIn("colorRoles", study)
        self.assertNotIn("designStudy", json.loads(prompt(plan(homeFirst=False))[1]))

    def test_context_overrides_are_local(self):
        req = plan(text="뉴스 목록을 읽는 웹")
        models = candidate(learning.bundled())
        token = learning.CURRENT.set(models)
        try:
            with patch.object(learning.open_palette, "guidance", return_value="tones") as tones:
                self.assertEqual(json.loads(prompt(req)[1])["designStudy"]["colorRoles"], "tones")
                tones.assert_called_once_with(req, models["palette"])
        finally:
            learning.CURRENT.reset(token)
        self.assertNotEqual(json.loads(prompt(req)[1])["designStudy"]["colorRoles"], "tones")

    def test_invalid_update_rejected_as_a_unit(self):
        base = learning.bundled()
        self.assertEqual(learning.changes(base, deepcopy(base)), [])
        self.assertEqual(learning.changes(base, candidate(base)), ["palette"])
        invalid = candidate(base)
        invalid["layout"]["profiles"]["browse"]["title"] = "not numeric"
        for data in (None, {}, {"layout":base["layout"]}, invalid, dict(base, arbitrary="text")):
            self.assertFalse(learning.valid(data))
            with self.assertRaises(ValueError):
                learning.changes(base, data)
        for field in ("version", "sha512", "weights", "metrics"):
            newer = candidate(base)
            newer["palette"][field] = base["palette"][field]
            with self.assertRaises(ValueError):
                learning.changes(base,newer)
        # New metadata without a better actual composition must not pass.
        changed = deepcopy(base)
        changed["layout"].update(revision="a"*40, sha256="b"*64)
        with self.assertRaises(ValueError):
            learning.changes(base,changed)

    def test_storage_upgrades_only_retired_component_ids(self):
        from server import atelier_online as online
        old = learning.bundled()
        database = store.PostgresHistory("no-database")
        db = Mock()
        for version in ("a"*64, online.BASE, None):
            stored = dict(old,atelier={"base":version,"rows":[],"run":"4"})
            self.assertFalse(learning.valid(stored))
            db.execute.return_value.fetchone.return_value = (8,learning.encode(stored).decode())
            if version == "a"*64:
                self.assertEqual(database.newest(db),(8,old))
            else:
                with self.assertRaises(ValueError):
                    database.newest(db)
        with patch.object(store,"_transaction") as tx:
            db=tx.return_value.__enter__.return_value
            db.execute.return_value.fetchone.return_value=(8,learning.encode(old).decode())
            with patch.object(store,"changes",return_value=["atelier"]):
                with self.assertRaisesRegex(ValueError,"Unbound"):
                    database.promote(9,learning.digest(old),dict(old,atelier={"run":"10"}))

    def test_storage_guard_rejects_replay_and_stale_revision(self):
        old = learning.bundled()
        previous = learning.digest(old)
        database = store.PostgresHistory("no-database")
        with patch.object(store, "_transaction") as transaction:
            db = transaction.return_value.__enter__.return_value
            db.execute.return_value.fetchone.return_value = (7, learning.encode(old).decode())
            for run, revision in ((6,previous), (7,previous), (8,"stale")):
                with self.assertRaises(ValueError):
                    database.promote(run, revision, candidate(old))
            self.assertEqual(database.promote(8, previous, old), [])
            self.assertFalse(any("INSERT" in c.args[0] for c in db.execute.call_args_list))
            self.assertEqual(database.promote(9, previous, candidate(old)), ["palette"])
            self.assertEqual(db.execute.call_args.args[1][0], 9)
            db.execute.return_value.fetchone.return_value = (9,"{}")
            with self.assertRaises(ValueError):
                database.newest(db)


@unittest.skipUnless(jwt and hasattr(jwt, "PyJWK"), "Requires team dependencies")
class HostedTests(unittest.TestCase):
    origin = "https://team-test.local"
    workflow = "soodang42/UI-PICK/.github/workflows/design-learning.yml@refs/heads/main"

    @classmethod
    def setUpClass(cls):
        cls.private = rsa.generate_private_key(public_exponent=65537,key_size=2048)

    def setUp(self):
        from server.team import team_app

        self.old = learning.bundled()
        self.new = candidate(self.old)
        self.history = Mock(spec=store.PostgresHistory)
        self.history.read.return_value = (7,self.old)
        self.history.promote.return_value = ["palette"]
        self.hosted = store.HostedLearning(self.history)
        self.history.reset_mock()
        envelope = Fernet(Fernet.generate_key()).encrypt(b"fixture-only").decode()
        app = team_app("team-test.local", [envelope], "fixture-only-"*4, Mock(), learning=self.hosted)
        self.client = TestClient(app,base_url=self.origin)
        self.addCleanup(self.client.close)
        key = patch.object(github_identity,"_key",return_value=self.private.public_key())
        key.start()
        self.addCleanup(key.stop)
        self.packet = learning.encode({"previous":learning.digest(self.old), "models":self.new})

    def proof(self, path, raw, **fields):
        now = int(time())
        claims = dict(
            iss="https://token.actions.githubusercontent.com",
            aud=self.origin+path+"/"+sha256(raw).hexdigest(),
            sub="repo:soodang42@221828961/UI-PICK@1500436699:ref:refs/heads/main",
            repository="soodang42/UI-PICK",repository_id="1500436699",repository_owner_id="221828961",
            repository_visibility="private",runner_environment="github-hosted",ref="refs/heads/main",
            actor_id="221828961",workflow_ref=self.workflow,job_workflow_ref=self.workflow,
            run_id="8",event_name="schedule",iat=now-5,nbf=now-5,exp=now+120)
        return jwt.encode(claims | fields,self.private,algorithm="RS256",headers={"kid":"fixture"})

    def post(self, path, raw, token=None, **headers):
        signed = token or self.proof(path,raw)
        return self.client.post(path,content=raw,headers={
            "Authorization":"Bearer "+signed,"Content-Type":"application/json",**headers})

    def test_state_and_manual_publish(self):
        state = self.post(store.STATE,b"{}")
        self.assertEqual(state.status_code,200)
        self.assertIn("no-store",state.headers["cache-control"])
        self.assertEqual(state.json(),{"models":self.old,"revision":learning.digest(self.old)})
        proof = self.proof(store.PUBLISH,self.packet,event_name="workflow_dispatch")
        published = self.post(store.PUBLISH,self.packet,proof)
        self.assertEqual(published.status_code,200)
        self.assertEqual(published.json(),{"updated":["palette"],"revision":learning.digest(self.new)})
        self.history.promote.assert_called_once_with(8,learning.digest(self.old),self.new)
        self.assertEqual(self.hosted.current,self.new)

    def test_proof_binds_bytes_path_origin_workflow_and_run(self):
        token = self.proof(store.STATE,b"{}")
        for path,raw in ((store.STATE,b"{ }"),(store.PUBLISH,b"{}")):
            self.assertEqual(self.post(path,raw,token).status_code,403)
        signed = self.proof(store.PUBLISH,self.packet)
        self.assertEqual(self.post(store.PUBLISH,self.packet+b" ",signed).status_code,403)
        login = self.workflow.replace("design-learning","team-login")
        for updates in ({"aud":"https://other.local"+store.STATE+"/"+sha256(b"{}").hexdigest()},
                        {"run_id":"0"},{"run_id":"bad"},{"event_name":"push"},{"actor_id":"42"},
                        {"workflow_ref":login,"job_workflow_ref":login,"event_name":"workflow_dispatch"}):
            self.assertEqual(self.post(store.STATE,b"{}",self.proof(store.STATE,b"{}",**updates)).status_code,403)
        self.history.read.assert_not_called()
        self.history.promote.assert_not_called()

    def test_failed_load_falls_back_and_recovers(self):
        self.history.read.side_effect = RuntimeError("private diagnostic")
        hosted = store.HostedLearning(self.history)
        self.assertFalse(hosted.ready)
        self.assertEqual(hosted.current,self.old)
        proof = self.proof(store.STATE,b"{}")
        outage = hosted.exchange(self.origin,store.STATE,proof,b"{}")
        self.assertEqual(outage.status_code,503)
        self.assertNotIn(b"diagnostic",outage.body)
        self.history.read.side_effect = None
        self.history.read.return_value = (8,self.new)
        self.assertEqual(hosted.exchange(self.origin,store.STATE,proof,b"{}").status_code,200)
        self.assertTrue(hosted.ready)
        self.assertEqual(hosted.current,self.new)

    def test_invalid_or_failed_publish_keeps_active_model(self):
        for headers in ({"Origin":self.origin},{"Cookie":"session=fixture"},{"Content-Type":"text/plain"}):
            self.assertEqual(self.post(store.PUBLISH,self.packet,**headers).status_code,403)
        self.assertEqual(self.post(store.PUBLISH,b"x"*(store.MAX_BYTES+1)).status_code,413)
        for raw,code in ((b"{}",422),(b'{"previous":"x","models":{}}',422),(b"{",409)):
            self.assertEqual(self.post(store.PUBLISH,raw).status_code,code)
        self.history.promote.assert_not_called()
        for error,code in ((ValueError(),409),(RuntimeError(),503)):
            self.history.promote.side_effect = error
            self.assertEqual(self.post(store.PUBLISH,self.packet).status_code,code)
            self.assertEqual(self.hosted.current,self.old)
