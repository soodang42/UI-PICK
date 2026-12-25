"""Run local day 20 checks without --live. Use --server-only for a partial checkout."""
import argparse
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--server-only', action='store_true')
options = parser.parse_args()
checks = [
    ['node', '--check', 'tests/guide-compare.mjs'],
    ['node', '--test', 'tests/guide-window.test.mjs'],
    [sys.executable, '-m', 'unittest', 'server.tests.test_guide'],
    [sys.executable, 'tests/guide-batch.py'],
]
if not options.server_only:
    checks.extend([
        ['node', '--import', 'tsx', 'tests/guide-compare.mjs'],
        ['node', '--import', 'tsx', 'tests/guide-compare.mjs', '--fresh'],
        ['node', '--import', 'tsx', 'tests/guide-compare.mjs', '--day20'],
        ['node', '--import', 'tsx', 'tests/guide-corrections.mjs'],
        [sys.executable, '-m', 'unittest', 'server.tests.test_menu_study', 'server.tests.test_visual_brief'],
        ['node', 'build.mjs'],
        ['node', 'tests/refine-browser.mjs'],
        ['node', 'tests/guide-browser.mjs'],
        ['node', 'tests/studio-edit-transfer.mjs'],
        ['node', 'tests/studio-export.mjs'],
        [sys.executable, 'tests/guide-bridge.py'],
        ['node', 'tests/corrections-browser.mjs'],
    ])
for step, cmd in enumerate(checks, 1):
    print(f'[{step}/{len(checks)}]', *cmd, flush=True)
    if cmd[-1] in ('tests/guide-compare.mjs', '--fresh', '--day20') and '--import' in cmd:
        result = subprocess.run(cmd, cwd=root, stdout=subprocess.PIPE, encoding='utf-8')
        print(result.stdout, flush=True)
        if not result.returncode:
            report = json.loads(result.stdout)
            if not (report['total'] > 0 and report['rowsRun'] == report['total']
                    == report['deviceAll'] == report['deviceGuidedAll']):
                sys.exit(f"Regression in {report['fixture']}. Check device9 and guided9.")
    else:
        result = subprocess.run(cmd, cwd=root)
    if result.returncode:
        sys.exit(f'Stopped at step {step}. Remaining checks not run.')
print('Server checks passed. Browser checks skipped.' if options.server_only else
      'Offline checks passed. No live model calls.')
