import unittest
from copy import deepcopy

from server.home_plan import plan_screens


def page(name, goal=None):
    return {"name": name, "goal": goal or name+"에서 작업하기"}


class EntryPlanTests(unittest.TestCase):
    def setUp(self):
        self.tasks = [page("현장 기록"), page("사진 상세"), page("보관함")]

    def names(self, text="", surface="app", screens=None):
        return [p["name"] for p in plan_screens(self.tasks if screens is None else screens, text, surface)]

    def test_preserve_every_task_and_no_batch_limit(self):
        tasks = [page(f"관찰 {i}") for i in range(31)]
        initial = deepcopy(tasks)
        for surface in ("app", "both", "web"):
            result = plan_screens(tasks, "낯선 관찰 도구", surface)
            n = 1 if surface == "web" else 2
            self.assertEqual(result[n:], initial)
            self.assertEqual(result[n-1]["name"], "홈")
            self.assertIn("대표 기능", result[n-1]["goal"])
            if n == 2:
                self.assertEqual(result[0]["name"], "시작 화면")
            self.assertEqual(plan_screens(result, "낯선 관찰 도구", surface), result)
        self.assertEqual(tasks, initial)

    def test_aliases_and_separate_tasks(self):
        src = [page("메인", "즐겨찾기"), page("스플래시", "브랜드 심볼"), page("홈 설정"), page("Home screen", "내 상태"),
               page("메인 홈", "사용 이력"), page("Splash", "첫 애니메이션"), page("촬영 시작"), page("온보딩")]
        result = plan_screens(src, "", "both")
        self.assertEqual([s["name"] for s in result], ["시작 화면", "홈", "홈 설정", "촬영 시작", "온보딩"])
        self.assertEqual(result[0]["goal"], "브랜드 심볼 첫 애니메이션")
        for goal in ("즐겨찾기", "내 상태", "사용 이력"):
            self.assertIn(goal, result[1]["goal"])
        self.assertEqual(plan_screens(result, "", "both"), result)

    def test_web_and_specific_exclusions(self):
        tasks = ["현장 기록", "사진 상세", "보관함"]
        self.assertEqual(self.names("일지 웹사이트", "web"), ["홈", *tasks])
        self.assertEqual(self.names("스플래시도 있는 웹", "web"), ["시작 화면", "홈", *tasks])
        for text in ("시작 화면 없이", "스플래시는 생략", "인트로 넣지 마", "no splash screen", "시작화면만 빼고 홈은 유지"):
            self.assertEqual(self.names(text), ["홈", *tasks], text)
        for text in ("홈은 빼 줘", "홈 화면 만들지 말고", "without a home screen", "메인은 필요 없어"):
            self.assertEqual(self.names(text), ["시작 화면", *tasks], text)
        for text in ("시작 화면과 홈 모두 생략", "홈, 스플래시 없이", "시작화면 빼고 홈도 제외", "no splash or home"):
            self.assertEqual(self.names(text), tasks, text)
        for text in ("로그인 없이 홈부터", "홈에서 검색은 제외", "홈 화면 빼지 말아 줘", "한 화면에서 작품 두 개 비교하고 따로 보관",
                     "회원 화면과 직원 화면을 분리해", "11페이지로 구성한 앱", "시작 화면 생략 없이"):
            self.assertEqual(self.names(text), ["시작 화면", "홈", *tasks], text)

    def test_one_screen_and_no_loss_of_function_goals(self):
        src = [page("Splash"), page("홈 화면"), *self.tasks]
        for text in ("단일 화면 앱", "원페이지 웹", "한 화면만 만들어", "화면은 하나만", "한 페이지로", "single-page site"):
            result = plan_screens(src, text, "app")
            self.assertEqual(len(result), 1)
            self.assertEqual(result[0]["name"], "현장 기록")
            for task in self.tasks:
                self.assertIn(task["goal"], result[0]["goal"])
        self.assertEqual(self.names("홈 화면만 만들어 줘"), ["홈"])
        self.assertEqual(self.names("스플래시만 디자인해 줘"), ["시작 화면"])

    def test_explicitly_omit_generated_entries(self):
        self.assertEqual(self.names("시작 화면과 홈 둘 다 빼", screens=[page("시작 화면"), page("메인"), page("관측")]), ["관측"])
        self.assertEqual(self.names("홈 없이", "web", [page("메인")]), ["작업 화면"])
