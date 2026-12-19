from unittest import TestCase

from server.affordance import ACTIONS, HINTS, MODEL, signals, suggest


class AffordanceTests(TestCase):
    def test_schema_and_report(self):
        self.assertEqual(set(MODEL['words']), set(ACTIONS['labels']))
        self.assertEqual(set(MODEL['targets']), set(HINTS))
        self.assertEqual(len(MODEL['weights']), len(HINTS))
        self.assertTrue(all(len(row) == len(MODEL['words']) for row in MODEL['weights']))
        metrics = MODEL['metrics']
        self.assertEqual(len(set(data['sha256'] for data in metrics.values())),3)
        self.assertGreater(metrics['test']['new_combinations']['n'], 0)

    def test_korean_bridge(self):
        text = '도자기 유약 배합 비율과 가마 온도를 기록하고 소성 전후를 비교하는 공방 웹'
        self.assertTrue({'compare','record'} <= signals(text))
        self.assertIn(HINTS['field'], suggest(text))
        self.assertNotIn(HINTS['map'], suggest(text))
        self.assertIn(HINTS['map'], suggest('별똥별 관측 지점 지도'))
        self.assertIn(HINTS['gallery'], suggest('새 깃털 사진'))

    def test_abstain(self):
        for text in ('', '무언가 신기한 앱', '낯선 아이디어', '지도 없이 사진 기록', 'no photos'):
            self.assertEqual(suggest(text), [], text)

    def test_suggestions_are_bounded_and_never_echo_brief(self):
        for text in ('search for a comet', '지도 검색과 일정 공유 계산 및 편집', '유약을 기록하고 비교해'):
            actual = suggest(text)
            self.assertLessEqual(len(actual), 3)
            self.assertEqual(len(set(actual)), len(actual))
            self.assertTrue(set(actual) <= set(HINTS.values()))
            self.assertEqual(suggest(text), actual)
