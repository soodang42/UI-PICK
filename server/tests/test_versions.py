"""Exercise the team gate and a disposable, migrated loopback PostgreSQL instance."""
import os
import unittest
from unittest.mock import patch
from uuid import uuid4

from server.tests import test_team


@unittest.skipUnless(os.getenv("UIPICK_TEST_VERSION_PORT") and test_team.Fernet,
                     "Needs a disposable local versions database and team dependencies")
class VersionTests(unittest.TestCase):
    def test_roundtrip(self):
        port = int(os.environ["UIPICK_TEST_VERSION_PORT"])
        with patch.dict(os.environ, UIPICK_PROJECT_DATABASE_URL=
                        f"postgresql://postgres@127.0.0.1:{port}/postgres?sslmode=disable"):
            import psycopg
            from server.versions import check_version_store
            dsn = os.environ["UIPICK_PROJECT_DATABASE_URL"]
            self.assertEqual(check_version_store(dsn), "ok")
            with psycopg.connect(dsn) as db:
                self.assertEqual(db.execute("select count(*) from uipick_private.versions where owner_key like 'probe-%'").fetchone()[0], 0)
            fixture = test_team.TeamTests()
            self.addCleanup(fixture.doCleanups)
            fixture.setUp()
            site = fixture.site
            url = "/api/versions"
            self.assertEqual(site.post(url, json={}).status_code, 401)
            fixture.login(fixture.codes[0])
            self.assertEqual(site.post(url, json={}).status_code, 403)
            headers = {"x-ui-pick": site.get("/api/status").json()["token"]}

            def send(payload, status=200):
                res = site.post(url, json=payload, headers=headers)
                self.assertEqual(res.status_code, status, res.text)
                return res.json()

            key = str(uuid4())
            design = {"id":"p", "name":"시험", "screens":[{"locks":{"font":True}}],
                      "web":{"pages":[]}, "notes":"x"*80000}
            data = {"key":key, "design":design, "label":"첫 버전"}
            send(data)
            send(data)
            self.assertEqual(send({"key":key}), design)
            self.assertEqual([item["key"] for item in send({})], [key])
            fixture.login(fixture.codes[1])
            self.assertEqual(send({}), [])
            send({"key":key}, 404)
            self.assertEqual(fixture.calls, 0)
