import unittest
from copy import deepcopy

from server.home_plan import plan_screens
from server.navigation import ICONS, plan_navigation


def menu(target, label=None, icon="grid"):
    return {"target": target, "label": label or target, "icon": icon}


def screens(*names, text="", surface="app"):
    return plan_screens([{"name": n, "goal": n+" 단계의 목표"} for n in names], text, surface)


class NavigationTests(unittest.TestCase):
    def test_repeated_use_and_guest_controls(self):
        source = screens("촬영·품목 선택", "재질별 배출 안내", "보관함")
        original = deepcopy(source)
        for surface in ("app", "both"):
            pages, tabs = plan_navigation(source, "로그인 없이 분류하는 앱", surface, None)
            self.assertEqual(pages[:-1], source)
            self.assertEqual(pages[-1]["name"], "내 정보")
            for term in ("촬영·품목 선택", "이용 기록", "설정"):
                self.assertIn(term, pages[-1]["goal"])
            self.assertEqual(tabs, [menu("홈", icon="home"), menu("촬영·품목 선택", "촬영", "camera"),
                                    menu("보관함", icon="bookmark"), menu("내 정보", icon="user")])
            self.assertEqual(plan_navigation(pages, "", surface, tabs), (pages, tabs))
        self.assertEqual(source, original)

    def test_resolve_suggestions_against_real_names(self):
        source = screens("재생 목록", "테마 탐색", "아티스트 상세", "내 서재", "내 프로필")
        proposed = [menu("테마탐색", "산책", "compass"), menu("홈 화면", "메인", "list"),
                    menu("아티스트 상세"), menu("재생 목록", "재생", "music"), menu("테마 탐색"),
                    menu("보관함", "서재", "book"), menu("마이페이지", "나", "user")]
        pages, tabs = plan_navigation(source, "", "app", proposed)
        self.assertEqual(pages, source)
        self.assertEqual(tabs, [menu("홈", icon="home"), menu("테마 탐색", "산책", "compass"),
                                menu("재생 목록", "재생", "music"), menu("내 서재", "서재", "book"),
                                menu("내 프로필", "나", "user")])

    def test_only_backfill_meaningful_destinations(self):
        source = screens("기록 작성", "작품 상세")
        proposed = [menu("기록 작성", "기록", "edit"), menu("미정"), menu("저장한 항목", "저장", "bookmark"),
                    menu("마이 페이지", "마이", "user"), menu("내 정보"), menu("로그인")]
        pages, tabs = plan_navigation(source, "", "app", proposed)
        self.assertEqual([p["name"] for p in pages[len(source):]], ["저장한 항목", "마이 페이지"])
        self.assertIn("기록 작성", pages[-2]["goal"])
        self.assertEqual([t["target"] for t in tabs], ["홈", "기록 작성", "저장한 항목", "마이 페이지"])
        for text in ("간단한 타이머", "마이크로 초를 세는 앱", "My tool helps me track time"):
            self.assertEqual(plan_navigation(source, text, "app", None), (source, []))

    def test_no_unrequested_tabs(self):
        proposed = [menu("보관함"), menu("마이페이지")]
        for text, surface in (("갤러리", "web"), ("한 화면만 만들어 줘", "app"), ("홈만 만들어 줘", "both"),
                              ("하단 메뉴 없이", "app"), ("하단 탭은 빼 줘", "both"), ("no bottom nav", "app"),
                              ("보관함과 마이페이지 모두 빼 줘", "app"), ("without favorites or profile", "app")):
            source = screens("그리기", "결과", text=text, surface=surface)
            self.assertEqual(plan_navigation(source, text, surface, proposed), (source, []), text)
        source = screens("활동 검색", "보관함")
        pages, tabs = plan_navigation(source, "마이페이지는 만들지 마", "app", proposed)
        self.assertEqual(pages, source)
        self.assertEqual([t["target"] for t in tabs], ["홈", "활동 검색", "보관함"])

    def test_invalid_tabs_cannot_invent_pages_or_action_targets(self):
        source = screens("촬영", "권한 동의", "장면 상세", "분석 결과", "착용 안내", "저장 완료", "검색", "탐색",
                         "설정", "장바구니", "이용 기록", "음악", "월간 일정")
        proposed = [None, {}, menu("존재하지 않는 탭"), menu("검색", "<보기>", "bad"), menu("촬영", "검색", []),
                    menu("촬영"), menu("탐색", "한눈에 둘러보는 장소 탐색", "compass"),
                    *[menu(p["name"]) for p in source]]
        pages, tabs = plan_navigation(source, "", "app", proposed)
        self.assertEqual(pages, source)
        self.assertEqual([t["target"] for t in tabs], ["홈", "검색", "촬영", "탐색", "설정"])
        self.assertEqual(len({t["label"] for t in tabs}), 5)
        self.assertTrue(all(t["icon"] in ICONS and 1 <= len(t["label"]) <= 6 for t in tabs))

    def test_omitted_home_is_not_reinserted(self):
        source = screens("지도", "채팅", "월간 일정", text="홈은 빼 줘")
        pages, tabs = plan_navigation(source, "홈은 빼 줘", "app", [menu("홈")])
        self.assertEqual(pages, source)
        self.assertEqual([t["target"] for t in tabs], ["지도", "채팅", "월간 일정"])
