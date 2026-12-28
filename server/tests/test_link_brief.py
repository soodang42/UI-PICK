import json
import socket
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from server.api import build_api
from server.link_brief import LinkError, NOTION_API, connect_public, notion_id, read_link


PAGE = "067dd719-a912-471e-a9a3-ac10710e7fdf"


class LinkBriefTest(unittest.TestCase):
    def test_html_body_is_extracted_without_chrome(self):
        html = ("<title>Brief</title><nav>Menu</nav><main><h1>Plan</h1>"
                "<p>Collect photos</p><script>Ignored</script>"
                "<p hidden>Hidden</p><p>Save favorites</p></main>")
        def fetch(url):
            return url, "text/html; charset=utf-8", html.encode()
        self.assertEqual(read_link("https://example.com/brief", fetch),
                         dict(name="Brief", text="Plan\nCollect photos\nSave favorites", truncated=False))

    def test_notion_orders_blocks_and_does_not_follow_subpages(self):
        def make(kind, text, children=()):
            return dict(value=dict(value=dict(type=kind, properties=dict(title=[[text]]), content=children)))
        data = {"recordMap": {"block": {"body": make("text", "Photo trading"),
                PAGE: make("page", "Poring", ["heading", "body", "page"]),
                "page": make("page", "Subpage", ["nested"]),
                "nested": make("text", "Not part of this brief"),
                "heading": make("header", "Required features")}}}
        def fetch(url, body):
            self.assertEqual(url, NOTION_API)
            self.assertEqual(json.loads(body)["pageId"], PAGE)
            return url, "application/json", json.dumps(data).encode()
        link = "https://example.notion.site/Poring-" + PAGE.replace("-", "") + "?source=copy_link"
        self.assertEqual(notion_id(link), PAGE)
        self.assertEqual(read_link(link, fetch)["text"], "Required features\nPhoto trading\nSubpage")

    def test_google_docs_exports_plain_text(self):
        def fetch(url):
            self.assertEqual(url, "https://docs.google.com/document/d/known-ID/export?format=txt")
            return url, "text/plain; charset=utf-8", "Team brief".encode()
        self.assertEqual(read_link("https://docs.google.com/document/d/known-ID/edit", fetch)["text"], "Team brief")

    def test_private_resolution_is_rejected_before_socket_creation(self):
        address = (socket.AF_INET, socket.SOCK_STREAM, socket.IPPROTO_TCP, "", ("127.0.0.1", 443))
        with patch("server.link_brief.socket.getaddrinfo", return_value=[address]), patch("server.link_brief.socket.socket") as sock:
            with self.assertRaisesRegex(LinkError, "private_link"):
                connect_public("private.example", 443, 2)
            sock.assert_not_called()

    def test_route_requires_session_and_does_not_call_ai(self):
        with TestClient(build_api(object(), nonce="fixture"), base_url="http://localhost") as client:
            body = {"url": "https://example.com/brief"}
            self.assertEqual(client.post("/api/brief/link", json=body).status_code, 403)
            with patch("server.api.read_link", return_value={"name": "Brief", "text": "Collect photos"}) as read:
                response = client.post("/api/brief/link", headers={"X-UI-Pick": "fixture"}, json=body)
                self.assertEqual(response.json(), {"name": "Brief", "text": "Collect photos"})
                read.assert_called_once_with(body["url"])
