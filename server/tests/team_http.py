"""Run the isolated Chrome smoke test from the repository root."""
import base64
import os
import subprocess
import threading
import time

import uvicorn
from cryptography.fernet import Fernet

from server.team import TeamBudget, team_app


if __name__ == "__main__":
    box = Fernet(base64.urlsafe_b64encode(b"x" * 32))
    app = team_app("ui-pick-test.local", [box.encrypt(b"sk-test-only").decode()],
                   "test" * 12, TeamBudget("", 0))
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=8876, access_log=False))
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    try:
        for _ in range(100):
            if server.started:
                break
            time.sleep(.05)
        if not server.started:
            raise RuntimeError("Test server didn't start")
        subprocess.run(["node", "tests/team-browser.mjs"], check=True,
                       env={**os.environ, "UIPICK_TEST_URL": "https://ui-pick-test.local"})
    finally:
        server.should_exit = True
        thread.join(4)
