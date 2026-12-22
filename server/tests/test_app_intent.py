"""App-only creation at the HTTP boundary, without a provider or usage ledger."""
import unittest
from unittest.mock import Mock

from fastapi.testclient import TestClient

from server.api import build_api
from server.app_intent import requests_web
from server.budget import TERRA


class AppCreationTests(unittest.TestCase):
    def test_explicit_web_targets(self):
        for text in (
            "친구와 공부하는 웹을 만들고 싶어", "여행 기록 웹사이트", "반응형 웹 페이지를 제작해줘",
            "카페 홈페이지", "웹앱을 만들어줘", "앱과 웹을 같이 만들어줘", "웹과 앱", "앱 + 웹",
            "앱 소개 랜딩 페이지", "웹으로만 만들어주세요", "Build a WEB site", "Mobile app and website", "ＷＥＢ app",
            "웹으로 쇼핑몰 만들어줘", "웹앱으로 예약 화면", "웹 앱으로 예약 화면",
            "데스크톱 앱 만들어줘", "데스크탑 대시보드", "ＰＣ용 채팅 앱", "Windows desktop application",
            "웹사이트를 참고해서 PC용 채팅 앱 만들어줘", "both a desktop app and a phone app",
            "PC 앱으로 만들어줘", "데스크톱 전용 앱", "웹으로 가계부 만들어줘",
        ):
            with self.subTest(text=text):
                self.assertTrue(requests_web(text))

    def test_web_references_and_non_web_targets(self):
        for text in (
            "웹사이트를 참고해서 운동 앱 만들어 줘", "웹사이트 디자인을 참고한 앱", "웹처럼 보이는 앱",
            "기존 사이트를 앱으로", "홈페이지를 모바일 앱으로 바꿔줘", "웹 말고 앱", "웹은 제외하고 앱만",
            "웹툰과 웹소설을 읽는 앱", "웹캠으로 공부하는 앱", "웹뷰 앱", "주간 인사이트",
            "웹 개발자용 앱", "App inspired by this website", "Turn my website into an app",
            "webtoon reader", "webcam app", "web search app", "app like the Airbnb website",
            "웹앱을 모바일 앱으로", "웹으로 화면을 공유하는 앱", "앱에서 웹으로 쇼핑몰을 열어주는 기능",
            "PC용 채팅 앱을 참고한 앱", "PC용 채팅 앱과 연동하는 모바일 앱", "PC용 게임을 조작하는 앱",
            "PC 화면을 공유하는 앱", "PC 앱을 휴대폰으로 조작하는 앱", "PC 앱은 제외하고 모바일만",
            "데스크톱 앱 말고 모바일만", "desktop app as a reference", "Turn my desktop app into a mobile app",
            "A mobile app that syncs with the desktop application", "mobile app without a desktop app",
            "PC 화면 캡처를 정리하는 앱", "웹으로 검색하는 앱 만들어줘", "PC용 게임 모니터링 앱",
        ):
            with self.subTest(text=text):
                self.assertFalse(requests_web(text))

    def test_web_creation_stops_before_provider_lookup(self):
        service = Mock()
        service.run.return_value = {"source": "ai"}
        base = {"consent": True, "project_id": "test", "text": "운동 일지"}
        with TestClient(build_api(service, nonce="offline"), base_url="http://localhost") as client:
            client.headers["X-UI-Pick"] = "offline"
            for route in ("analyze", "compose", "direct"):
                url = "/api/" + route
                target = {"model": TERRA} if route == "direct" else {"surface": "app"}
                blocked = [target | {"text": text} for text in (
                    "운동 일지 웹사이트를 만들어 줘", "웹으로 쇼핑몰 만들어줘", "PC용 채팅 앱", "웹앱으로 예약 화면",
                )]
                if route != "direct":
                    blocked.extend([{"surface": "web"}, {"surface": "both"}])
                for changes in blocked:
                    response = client.post(url, json=base | changes)
                    self.assertEqual(response.status_code, 422)
                    self.assertEqual(response.json()["error"], "app_only")
                service.model.assert_not_called()
                service.run.assert_not_called()
                text = "웹사이트처럼 보이는 웹툰 앱"
                response = client.post(url, json=base | target | {"text": text})
                self.assertEqual(response.status_code, 200)
                service.run.assert_called_once()
                self.assertEqual(service.run.call_args.args[0].text, text)
                service.reset_mock()
