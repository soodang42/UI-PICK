"""Local-only entry point: python -m server."""
import sys
import threading
import time
import webbrowser

import httpx
import uvicorn

URL = "http://127.0.0.1:8765/"


def ready():
    try:
        r = httpx.get(URL + "api/status", trust_env=False, timeout=1)
        return r.status_code == 200 and {"available", "token", "remaining_krw"} <= r.json().keys()
    except (httpx.HTTPError, ValueError, AttributeError):
        return False


def when_ready():
    for _ in range(15):
        if ready():
            webbrowser.open(URL)
            break
        time.sleep(.25)

if __name__ == "__main__":
    if "--open" in sys.argv:
        if ready():
            webbrowser.open(URL)
            sys.exit(0)
        threading.Thread(target=when_ready, daemon=True).start()
    print("UI PICK  " + URL + "  (Ctrl+C to stop)")
    uvicorn.run("server.app:app", host="127.0.0.1", port=8765, access_log=False, log_level="warning")
