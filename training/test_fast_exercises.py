"""No numerical packages required for the parallel worker."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from training import night_train as night
from training.fast_exercises import Fast,COLUMNS,packed


class WorkerTests(unittest.TestCase):
    def test_exact_serial_parallel_agreement(self):
        train,_=night.sources()
        rows,styles=train[0]
        groups=[(rows[:11],styles)]
        expected=night.exercises(groups," / parity")
        with TemporaryDirectory() as d:
            worker=Fast(2,d)
            try:
                self.assertEqual(worker.compute(groups," / parity",None),expected)
                self.assertFalse((Path(d)/"matrix").exists())
                with self.assertRaises(ValueError):
                    worker.compute(groups," / parity",3)
                self.assertFalse((Path(d)/"matrix").exists())
            finally:
                worker.close()

    def test_unknown_field_and_backoff(self):
        self.assertEqual(packed({k:None for k in COLUMNS}),b"\xff"*len(COLUMNS))
        self.assertEqual(night.cadence({},None),360)
        self.assertEqual([night.cadence({"stable":k},True) for k in (0,7,8,24,60,500)],
                         [5,5,15,30,75,75])
