from unittest import TestCase

from server.affordance import ACTIONS
from server.parts import MODEL, predict


class PartsTests(TestCase):
    def test_data_and_parameters(self):
        self.assertEqual(MODEL['schema'], 'parts-v1')
        self.assertEqual(set(MODEL['signals']), set(ACTIONS['labels']))
        for m in MODEL['models'].values():
            self.assertEqual(len(m['intercept']), 5)
            self.assertEqual(len(m['weights']), 5)
            self.assertTrue(all(len(row) == len(MODEL['signals']) for row in m['weights']))
        report = MODEL['metrics']
        self.assertEqual(len({r['sha256'] for r in report.values()}), 3)
        for split in ('valid', 'test'):
            for part in report[split]['by_part'].values():
                self.assertGreaterEqual(part['boxes'], part['screens'])
                self.assertGreater(part['screens'], 0)
            macro = report[split]['macro']
            for name in ('rmse', 'brier'):
                self.assertLess(macro[name], macro['baseline_'+name])

    def test_no_signal_falls_back_to_priors(self):
        prior = predict('')
        for name, model in MODEL['models'].items():
            self.assertEqual(prior[name], dict(zip(MODEL['values'], model['prior'])))
        prior['field'].clear()
        self.assertIn('width', predict('')['field'])

    def test_predictions(self):
        self.assertNotEqual(predict('지도 검색'), predict('사진 촬영 및 공유'))
        self.assertNotEqual(predict('camera'), predict('calendar'))
        for text in ('', '주변 설치 미술 작품 찾기', '음악을 재생하고 날짜별로 저장',
                     'search map create stats schedule alert total compare camera share chat '
                     'tasks vote timer saved cart review music'):
            actual = predict(text)
            self.assertEqual(set(actual), {'button','image','row','field','text','icon'})
            self.assertEqual(actual, predict(text))
            for p in actual.values():
                self.assertEqual(set(p), {'width','height','x','y','repeat'})
                self.assertTrue(all(isinstance(v, float) and 0 <= v <= 1 for v in p.values()))
                for size, center in (('width','x'), ('height','y')):
                    self.assertLessEqual(p[size]/2, p[center])
                    self.assertLessEqual(p[center], 1-p[size]/2)
