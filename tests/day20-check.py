"""Run local day 20 checks without --live. Use --server-only for a partial checkout."""
import argparse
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
        ['node', 'build.mjs'],
        ['node', 'tests/refine-browser.mjs'],
        ['node', 'tests/guide-browser.mjs'],
    ])
for step, cmd in enumerate(checks, 1):
    print(f'[{step}/{len(checks)}]', *cmd, flush=True)
    result = subprocess.run(cmd, cwd=root)
    if result.returncode:
        sys.exit(f'Stopped at step {step}. Remaining checks not run.')
print('Server checks passed. Browser checks skipped.' if options.server_only else
      'Offline commands completed. Inspect comparison scores separately.')
