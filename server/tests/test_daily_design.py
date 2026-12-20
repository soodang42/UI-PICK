"""Exercise the CI coordinator offline, including stale state and partial failures."""
from contextlib import redirect_stdout
import copy
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from training import daily_design as daily


class DailyTest(unittest.TestCase):
    def setUp(self):
        self.previous = daily.bundled()
        self.tmp = TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.out = Path(self.tmp.name)
        self.sent = []
        self.current = self.previous

    def exchange(self, path, payload):
        if path == daily.STATE:
            self.assertEqual(payload, {})
            return {"models":self.current, "revision":daily.digest(self.current)}
        self.assertEqual(path, daily.PUBLISH)
        self.assertEqual(payload["previous"], daily.digest(self.previous))
        self.sent.append(payload["models"])
        updated = daily.changes(self.current, payload["models"])
        self.current = payload["models"]
        return {"updated":updated,"revision":daily.digest(self.current)}

    def run_job(self, change, exchange=None):
        with (patch.object(daily,"exchange",side_effect=exchange or self.exchange),
              patch.object(daily,"refresh",side_effect=change), redirect_stdout(StringIO())):
            return daily.run(self.out)

    def test_offline_component_update_and_publication(self):
        from server import atelier_online as online
        from training.atelier_daily import update
        run="2026122101"
        packet, stats = update(None,run)
        self.assertEqual(stats["records"], 231*24)
        self.assertTrue(stats["accepted"])
        self.assertTrue(online.improved(None,packet))
        self.assertFalse(online.improved(packet,packet))
        self.assertEqual(set(stats["after"]), {"art","colours","type","geometry","buttons","tabs"})
        self.assertTrue(all(stats["after"][k]<=v for k,v in stats["before"].items()))
        with (patch.object(daily,"exchange",side_effect=self.exchange),
              patch.object(daily,"refresh",side_effect=lambda name,old:old),
              patch("training.atelier_daily.update",return_value=(packet,stats)),
              redirect_stdout(StringIO())):
            self.assertEqual(daily.run(self.out,batch=run),0)
        self.assertEqual(self.current["atelier"],packet)
        self.assertLess(len(daily.encode({"previous":daily.digest(self.previous),"models":self.current})),49152)
        self.assertIn("5,544", (self.out/"training.md").read_text(encoding="utf8"))
        with self.assertRaises(ValueError):
            daily.changes(self.current,self.previous)
        with patch("training.atelier_daily.split_digest",return_value="diff"):
            with self.assertRaises(ValueError):
                update(packet,"1234")

    def test_invalid_or_unobserved_changes(self):
        from server import atelier_online as online
        packet = dict(base=online.BASE,run="1",rows=copy.deepcopy(online.INITIAL))
        self.assertTrue(online.valid(packet))
        self.assertFalse(online.improved(None,packet))
        for change in (dict(base=""),dict(run="bad"),dict(rows=[]),dict(extra="unexpected")):
            self.assertFalse(online.valid({**packet,**change}))
        i = next(i for i,ok in enumerate(online.supported()) if not ok and len(packet["rows"][i])>1)
        row = packet["rows"][i]
        idx = row.index(max(row))
        row[idx] -= 1
        row[idx-1] += 1
        self.assertEqual(sum(row),online.SCALE)
        self.assertFalse(online.valid(packet))

    def test_rechecked(self):
        self.assertEqual(self.run_job(lambda key,old:old), 0)
        self.assertEqual(self.sent, [self.previous])
        self.assertIn("재조회 성공", (self.out/"training.md").read_text(encoding="utf8"))
        self.assertEqual(json.loads((self.out/"models.json").read_bytes()), self.previous)

    def test_do_not_overwrite_on_outage(self):
        self.assertEqual(self.run_job(lambda key,old:old,TimeoutError), 1)
        self.assertEqual(self.sent, [])
        self.assertTrue((self.out/"models.json").exists())

    def test_reject_bad_refresh(self):
        def unsafe(key, old):
            if key == "layout":
                raise TimeoutError()
            return dict(old, extra="bad")
        self.assertEqual(self.run_job(unsafe),1)
        self.assertEqual(self.sent,[self.previous])

    def test_publication_requires_readback(self):
        def improved(key, old):
            if key == "layout":
                return old
            candidate = copy.deepcopy(old)
            candidate["version"]="5.99.99"
            candidate["sha512"]="a"*128
            candidate["metrics"]["rmse"] *= .9
            candidate["weights"][0][0] += .0001
            return candidate
        def stale(path, payload):
            response = self.exchange(path,payload)
            self.current = self.previous
            return response
        self.assertEqual(self.run_job(improved,stale),1)
        self.assertNotEqual(self.sent[0],self.previous)
        self.assertEqual(self.run_job(improved),0)
        self.assertEqual(self.current, self.sent[0])

    @patch.object(daily.time, "sleep")
    def test_retry_only_read_during_startup(self,sleep):
        attempts=[]
        def startup(path, packet):
            attempts.append(path)
            if len(attempts)<3:
                raise daily.ServiceStarting()
            return self.exchange(path,packet)
        self.assertEqual(self.run_job(lambda k,v:v,startup),0)
        self.assertEqual(attempts,[daily.STATE]*3+[daily.PUBLISH,daily.STATE])
        self.assertEqual(sleep.call_count,2)
        sleep.reset_mock()
        self.assertEqual(self.run_job(lambda k,v:v,RuntimeError),1)
        sleep.assert_not_called()

    @patch.object(daily.time, "sleep")
    def test_no_repeated_publish_or_unbounded_retry(self,sleep):
        def gateway(path,packet):
            if path==daily.PUBLISH:
                raise daily.ServiceStarting()
            return self.exchange(path,packet)
        self.assertEqual(self.run_job(lambda k,v:v,gateway),1)
        sleep.assert_not_called()
        self.assertEqual(self.run_job(lambda k,v:v,daily.ServiceStarting),1)
        self.assertEqual(sleep.call_count,3)

    def test_proof_covers_exact_bytes(self):
        from urllib.parse import parse_qs, urlsplit
        with (patch.dict("os.environ", {"ACTIONS_ID_TOKEN_REQUEST_URL":"https://example.org/id?k=a",
                                        "ACTIONS_ID_TOKEN_REQUEST_TOKEN":"once"}),
              patch.object(daily,"request",side_effect=[{"value":"proof"},{}]) as request):
            daily.exchange(daily.STATE, {})
        url, token = request.call_args_list[0].args
        packet = request.call_args_list[1].args
        self.assertEqual(packet, (daily.ORIGIN+daily.STATE, "proof", b"{}"))
        self.assertEqual(token,"once")
        self.assertEqual(parse_qs(urlsplit(url).query),{"k":["a"],"audience":[packet[0]+"/"+daily.digest({})]})
