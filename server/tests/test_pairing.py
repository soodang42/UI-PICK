from unittest import TestCase

from server.pairing import features, load, suggest


class PairingTests(TestCase):
    def test_feature_symmetry(self):
        for a,b in [('#849EC4','#ff9a9a'), ('#000000','#ffffff'), ('#aaaaaa','#aaaaaa')]:
            self.assertEqual(features(a,b),features(b,a))
            self.assertEqual(len(features(a,b)),18)

    def test_control_counts_and_gate(self):
        model = load()
        metrics = model['metrics']
        self.assertEqual(sum(s['plates'] for s in metrics.values()),348)
        self.assertEqual(sum(s['real'] for s in metrics.values()),1045)
        self.assertTrue(all(s['real']==s['synthetic'] for s in metrics.values()))
        gate = all(metrics[k]['auc']>=.58 and metrics[k]['accuracy']>=.52 for k in ('valid','test'))
        self.assertEqual(model['accepted'],gate)
        if not gate:
            self.assertNotIn('weights',model)
            self.assertNotIn('colors',model)
            self.assertEqual(suggest('#2468fa','#f3f5fa'),[])

    def test_invalid_colors(self):
        for c in ('', 'blue', '#abcd', '#ffffff00', '123456'):
            self.assertEqual(suggest(c,'#ffffff'),[])
            self.assertEqual(suggest('#111111',c),[])
