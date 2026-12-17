"""Local-only entry point: python -m server."""
import uvicorn

if __name__ == "__main__":
    print("UI PICK   http://127.0.0.1:8765/   종료하려면 Ctrl+C")
    uvicorn.run("server.app:app", host="127.0.0.1", port=8765, access_log=False, log_level="warning")
