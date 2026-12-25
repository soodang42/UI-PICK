"""Offline contract check for the ten comparison fixtures, not an AI quality score."""
import json
import subprocess
import sys
import unittest
from pathlib import Path
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from server.tests import test_guide as fixtures
# Use the project's tsx loader when installed. Recent Node also supports
# stripping the fixture's type-only import without a full frontend build.
SCRIPT = """
import {guideWindow} from './tests/guide-window.mjs'
import {cases} from './tests/fixtures/guide.ts'
let ms = 0
const gate = guideWindow(() => ms, async delay => { ms += delay })
const times = []
for (let i = 0; i < cases.length * 2; i++) {
  await gate.ready()
  times.push(ms / 1000)
  gate.completed()
}
console.log(JSON.stringify({cases,times}))
"""


class GuideBatch(unittest.TestCase):
    def test_compare_window(self):
        args = ['node']
        if (ROOT / 'node_modules/tsx').exists():
            args.extend(['--import', 'tsx'])
        else:
            args.append('--experimental-strip-types')
        batch = json.loads(subprocess.check_output(
            [*args, '--input-type=module', '-e', SCRIPT], cwd=ROOT, timeout=20))
        self.assertEqual(len(batch['cases']), 10)
        # Reuse the temporary SQLite ledger and MockTransport. No live credentials.
        harness = fixtures.GuideTests()
        self.addCleanup(harness.doCleanups)
        harness.setUp()
        self.addCleanup(harness.client.close)
        remaining = harness.status['remaining_krw']
        for i, (text, subject, required, excluded) in enumerate(batch['cases']):
            body = dict(fixtures.BODY, project_id=f'guide-test-G{i+1}', text=text)
            plan = dict(fixtures.PLAN, subject=subject, purpose=subject,
                        required=required, excluded=excluded, details=[])
            cards = [dict(c, lead=subject, home=required[:1], tools=required,
                          labels=[subject], rows=[]) for c in fixtures.CARDS]
            for j, expected in enumerate((plan, fixtures.REVIEW)):
                if j:
                    body.update(phase='review', plan=reply['guide'], cards=cards)
                harness.result = expected
                with patch('server.guide.monotonic', return_value=batch['times'][2*i+j]):
                    response = harness.send(body)
                self.assertEqual(response.status_code, 200, (i, j, response.text))
                reply = response.json()
                self.assertEqual(reply['source'], 'ai')
                self.assertEqual(reply['guide'], expected)
                self.assertGreater(reply['cost_krw'], 0)
                self.assertLessEqual(reply['cost_krw'], harness.status['guide_max_krw'])
                self.assertAlmostEqual(remaining - reply['cost_krw'], reply['remaining_krw'])
                remaining = reply['remaining_krw']
        self.assertEqual(len(harness.sent), 20)
        self.assertEqual(harness.service.budget.report()['total']['calls'], 20)


if __name__ == "__main__":
    unittest.main()
