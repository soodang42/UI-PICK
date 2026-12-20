import unittest
from training.study_data import read_rows
from server.study_prior import MODEL


class StudyTrainingTests(unittest.TestCase):
    def test_refit_and_field_order(self):
        try:
            from training.study_prior import fit
        except ImportError as e:
            self.skipTest(str(e))
        rows = read_rows()
        self.assertEqual(fit(rows),MODEL)
        self.assertGreaterEqual(len(set(r[0] for r in rows)),40)
        self.assertEqual(len(set(r[7] for r in rows)),len(rows))
