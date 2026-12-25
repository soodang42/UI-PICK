"""Exercise the built editor against a loopback server with no real provider or key."""
import json
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import threading
import time

import httpx
import uvicorn

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from server.api import build_api
from server.budget import Budget
from server.service import Service
from server.tests.test_guide import PLAN, REVIEW


def check():
    replies = iter([dict(PLAN, purpose='빈자리 확인', details=[
        dict(name='이용 요금', values=['1,500원', '1,200원', '2,000원'], badge=False)
    ]), REVIEW])

    def respond(request):
        item = dict(type='output_text', text=json.dumps(next(replies)))
        return httpx.Response(200, json=dict(status='completed',
            usage=dict(input_tokens=100, output_tokens=70),
            output=[dict(type='message', content=[item])]))

    if not (ROOT / 'dist/index.html').is_file():
        raise RuntimeError('Build first with node build.mjs')
    with tempfile.TemporaryDirectory() as temp, socket.socket() as sock:
        service = Service(Budget(Path(temp) / 'test.sqlite'), lambda _: 'mock',
                          httpx.MockTransport(respond))
        sock.bind(('127.0.0.1', 0))
        origin = 'http://127.0.0.1:' + str(sock.getsockname()[1])
        app = build_api(service)

        @app.get('/day20-mock-only')
        def marker():
            return {'transport': 'day20-httpx-mock'}

        server = uvicorn.Server(uvicorn.Config(app, log_level='warning'))
        thread = threading.Thread(target=server.run, kwargs={'sockets': [sock]}, daemon=True)
        thread.start()
        try:
            deadline = time.monotonic() + 15
            while not server.started:
                if not thread.is_alive() or time.monotonic() > deadline:
                    raise RuntimeError('Test server failed to start')
                time.sleep(.05)
            subprocess.run(['node', 'tests/guide-browser.mjs', '--mock-bridge', origin],
                           cwd=ROOT, check=True, timeout=150)
            if service.budget.report()['total']['calls'] != 2:
                raise AssertionError('Expected exactly one interpretation and one review')
            print('PASS browser -> FastAPI -> mocked provider -> SQLite')
        finally:
            server.should_exit = True
            thread.join(5)


if __name__ == '__main__':
    check()
