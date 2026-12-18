"""Offline integration fixture. The provider transport only speaks to an in-memory function."""
import json
import sys
import tempfile
from pathlib import Path

import httpx
import uvicorn

from server.app import create_app
from server.budget import Budget
from server.keys import OPENAI
from server.service import Service
from server.tests.test_service import success
from server.tests.test_planning import sample
from server.tests.test_composition import sample_design, detailed_sample


def mock(request):
    body = json.loads(request.content)
    data = json.loads(body["input"])
    if "variants" in body["text"]["format"]["schema"]["properties"]:
        sample = detailed_sample if body["max_output_tokens"] > 3600 else sample_design
        return success(OPENAI, json.dumps(sample(), ensure_ascii=False))
    if "brief" in data:
        # Intentionally include a mascot. The analyzer must drop it if the
        # consented brief did not ask for one, just like a real provider reply.
        return success(OPENAI, json.dumps(sample(with_avatar=True)))
    if data["text"] == "없는 후보":
        return success(OPENAI, "not JSON")
    items = data["candidates"]
    return success(OPENAI, json.dumps({"ranking": [{"id": i["id"], "reason": i["pro"]} for i in items[:3]],
                                      "questions": [], "notes": [], "edits": []}, ensure_ascii=False))


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as directory:
        service = Service(Budget(Path(directory) / "test.sqlite"), lambda _: "test-secret", httpx.MockTransport(mock))
        service.model = lambda: OPENAI
        port = 18767 if "--compose" in sys.argv else 18766 if "--planning" in sys.argv else 18765
        uvicorn.run(create_app(service), host="127.0.0.1", port=port,
                    access_log=False, log_level="warning")
