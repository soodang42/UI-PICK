import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from server.api import build_api
from server.budget import Budget
from server.keys import OPENAI
from server.service import Service
from server.tests.test_folio import tile
from server.tests.test_service import success


class ImageBriefTest(unittest.TestCase):
    def test_requires_explicit_consent_and_sends_only_selected_image(self):
        calls = []

        def provider(request):
            payload = json.loads(request.content)
            calls.append(payload)
            self.assertFalse(payload["store"])
            parts = payload["input"][0]["content"]
            self.assertEqual(parts[1], {"type": "input_image", "detail": "high", "image_url": tile()})
            self.assertNotIn("private-project", json.dumps(payload))
            return success(OPENAI, json.dumps({"text": "포토카드 목록과 검색"}))

        with tempfile.TemporaryDirectory() as folder, patch.dict("os.environ", {"UIPICK_ENABLE_IMAGE_API": "1"}):
            service = Service(Budget(Path(folder) / "db"), lambda _: "fixture", httpx.MockTransport(provider))
            with TestClient(build_api(service, nonce="fixture"), base_url="http://localhost") as client:
                headers = {"X-UI-Pick": "fixture"}
                body = dict(mode="text", project_id="private-project", consent=True, artContact=tile())
                route = "/api/brief/image"
                self.assertEqual(client.post(route, json=body).status_code, 403)
                self.assertEqual(client.post(route, headers=headers, json=body | {"consent": False}).status_code, 422)
                self.assertEqual(client.post(route, headers=headers,
                                             json=body | {"artContact": "https://example.com/photo.jpg"}).status_code, 422)
                self.assertFalse(calls)
                for mode in ("text", "reference"):
                    response = client.post(route, headers=headers, json=body | {"mode": mode}).json()
                    self.assertEqual((response["source"], response["text"]), ("ai", "포토카드 목록과 검색"))
                self.assertIn("visible writing", calls[0]["instructions"])
                self.assertIn("visual reference", calls[1]["instructions"])
