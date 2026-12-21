"""Synthetic CPU checks only. No training loop, source images or saved runs."""

from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

if __name__ == "__main__":
    import sys
    from types import SimpleNamespace

    # sequence_fit imports this CLI helper, whose unrelated production
    # dependencies would otherwise load an existing design model.
    sys.modules.setdefault("training.night_train", SimpleNamespace(awake=None))
    from training import framing_fit as fit
    from training.framing_fit import net as m, np, torch


@unittest.skipUnless(__name__ == "__main__", "Requires optional training environment")
class Framing(unittest.TestCase):
    def setUp(self):
        torch.set_num_threads(1)
        torch.random.default_generator.manual_seed(113)
        self.rgb = torch.rand(3, 3, 32, 32)
        self.out = Path(self.enterContext(TemporaryDirectory()))
        self.enterContext(patch.object(fit, "OUT", self.out))

    def test_inference_reflects_logits_before_normalizing(self):
        fm = m.prior.fm
        for mode in m.MODES:
            with self.subTest(mode=mode):
                model = m.Net(mode)
                with torch.no_grad():
                    a, h = model(fm.features(self.rgb))
                    b, _ = model(fm.features(self.rgb.flip(-1)))
                    self.assertEqual(a.shape, (3, 16, 16))
                    self.assertEqual(h.shape, (3, m.WIDTH, 16, 16))
                    expected = ((a + b.flip(-1)) / 2).flatten(1).softmax(-1)
                with patch.object(model.imitate, "forward", side_effect=AssertionError("teacher head")):
                    p = m.predict(model, self.rgb)
                    q = m.predict(model, self.rgb.flip(-1))
                    first = m.predict(model, self.rgb[:1])
                self.assertFalse(model.training)
                self.assertFalse(p.requires_grad)
                self.assertEqual(p.shape, (3, 256))
                self.assertTrue((p >= 0).all())
                torch.testing.assert_close(p.sum(1), torch.ones(3))
                torch.testing.assert_close(p, expected)
                torch.testing.assert_close(p, q.view(3, 16, 16).flip(-1).flatten(1))
                torch.testing.assert_close(first, p[:1])

    def test_loss_and_gradients_empty_singleton_and_mixed(self):
        op = torch.rand(256, 30)
        for mode in m.MODES:
            for n, count in ((1, 0), (1, 1), (3, 2)):
                with self.subTest(mode=mode, n=n, count=count):
                    model = m.Net(mode)
                    x = m.prior.fm.features(self.rgb[:n]).requires_grad_()
                    mask = torch.zeros(n, 16, 16)
                    mask[:count, 1, 14] = 1
                    guide = torch.zeros(n, 384, 16, 16) if mode != "local" else None
                    if guide is not None and count:
                        guide[:count].normal_()
                    loss = m.objective(model, x, mask, guide, op)
                    self.assertEqual(loss.ndim, 0)
                    self.assertTrue(torch.isfinite(loss))
                    loss.backward()
                    self.assertTrue(torch.isfinite(x.grad).all())
                    for name, param in model.named_parameters():
                        if name.startswith(("compress.", "add.")) and mode != "context":
                            self.assertIsNone(param.grad)
                        elif name.startswith("imitate.") and mode == "local":
                            self.assertIsNone(param.grad)
                        else:
                            self.assertIsNotNone(param.grad, name)
                            self.assertTrue(torch.isfinite(param.grad).all(), name)

    def test_augmentation_preserves_alignment_without_local_teacher(self):
        fg = torch.zeros(3, 16, 16)
        fg[:, 6:9, 7:10] = 1
        hidden = fg[:, None].expand(-1, 384, -1, -1)
        for mode in m.MODES:
            with self.subTest(mode=mode):
                rng = torch.Generator().manual_seed(29)
                x, y, h = m.augment(mode, self.rgb, fg, hidden, rng)
                self.assertEqual(x.shape, (3, 17, 16, 16))
                if mode == "local":
                    self.assertIsNone(h)
                    x2, y2, _ = m.augment(mode, self.rgb, fg, None, rng.manual_seed(29))
                    torch.testing.assert_close(x, x2)
                    torch.testing.assert_close(y, y2)
                else:
                    torch.testing.assert_close(h, y[:, None].expand_as(hidden))
        torch.testing.assert_close(m.swap_tone(self.rgb[:1], 1, rng), self.rgb[:1])

    def test_numpy_input_axes_and_projection(self):
        rgb = np.zeros((2, 32, 32, 3), dtype=np.uint8)
        rgb[1, 5, 9, 2] = 127
        deep = np.zeros((2, 16, 16, 384), dtype=np.float16)
        deep[0, 4, 10, 33] = -1
        rect = np.array([[2, 3, 3, 4], [0, 0, 16, 16]]) / 16
        batch = dict(x=rgb, patch=deep, rect=rect, group=np.array([0, 1]))
        masks = np.zeros((fit.K + 1, 2, 16, 16))
        masks[1, 0, 3, 2] = 0.5
        matrix = np.arange(30 * 256, dtype="f").reshape(2, 15, 256)
        with patch.object(fit.data, "operator", return_value=matrix):
            (x, y, h, groups), teacher, op = fit.inputs(batch, masks, torch.device("cpu"))
        np.testing.assert_array_equal(groups, batch["group"])
        np.testing.assert_allclose(x.numpy(), rgb.transpose(0, 3, 1, 2) / 255)
        np.testing.assert_array_equal(h.numpy(), deep.transpose(0, 3, 1, 2))
        np.testing.assert_array_equal(teacher.numpy(), masks)
        self.assertTrue(all(v.dtype == torch.float32 for v in (x, y, h, teacher, op)))
        self.assertEqual(y[0, 3, 2].item(), 1)
        self.assertEqual(y[0].sum().item(), 1)
        self.assertEqual(y[1].sum().item(), 256)
        np.testing.assert_array_equal((y[0].flatten() @ op).numpy(), matrix[:, :, 50].flatten())

    def test_omitted_group_is_unavailable_and_leakage_is_rejected(self):
        groups = np.tile(np.arange(fit.K), 2)
        mentor = fit.prior.mentor
        for fold in range(fit.K + 1):
            def synthetic(omit, groups, stamp):
                if fold < fit.K:
                    self.assertIn(fold, omit)
                idx = np.flatnonzero(np.isin(groups, omit))[::-1]
                maps = np.broadcast_to((idx + 1)[:, None, None], (len(idx), 16, 16))
                return idx, maps, "synthetic"

            with patch.object(mentor, "check", side_effect=synthetic):
                values, _ = mentor.nested(groups, fold, {})
            expected = np.where(groups == fold, 0, np.arange(len(groups)) + 1)
            np.testing.assert_array_equal(values, np.broadcast_to(expected[:, None, None], values.shape))

        masks = torch.zeros(fit.K + 1, len(groups), 16, 16)
        masks[1, 1, 4, 9] = 1.0e-8
        inputs = (torch.zeros(len(groups), 3, 32, 32), None, None, groups)
        with patch.object(fit, "stop"), patch.object(m.prior, "distill", side_effect=AssertionError):
            with self.assertRaisesRegex(ValueError, "Validation family"):
                fit.fit(inputs, masks, None, {}, 1, "local", m.SEEDS[0])

    def test_condition_whitelist(self):
        seed = m.SEEDS[0]
        for fold in range(fit.K + 1):
            for mode in m.MODES:
                self.assertEqual(fit.folder(fold, mode, seed), self.out / f"f{fold}-{mode}-{seed}")
        for args in ((-1, "local", seed), (fit.K + 1, "local", seed), ("../", "local", seed),
                     (1, "../local", seed), (1, "local", "../"), (1, "local", -1)):
            with self.assertRaises(ValueError):
                fit.folder(*args)
        with self.assertRaises(ValueError):
            m.Net("unknown")

    def test_checkpoint_and_validation_integrity(self):
        config = (0, "context", m.SEEDS[0])
        stamp = {"synthetic": 1}
        dest = fit.folder(*config)
        dest.mkdir()
        valid = dest / "valid.npz"
        model = m.Net(config[1])
        p = m.predict(model, self.rgb)
        np.savez(valid, ids=np.arange(3), outputs=np.stack([p.numpy()] * len(m.TIMES)))
        weights = {}
        for epoch in m.TIMES:
            path = dest / f"{epoch}.safetensors"
            fit.base.save_file(model.state_dict(), str(path))
            weights[str(epoch)] = fit.digest(path)
        record = dict(source=stamp, config=list(config), prob=fit.digest(valid), weights=weights)
        (dest / "record.json").write_text(fit.json.dumps(record), encoding="utf-8")
        self.assertEqual(fit.check(*config, stamp), record)
        with self.assertRaisesRegex(ValueError, "Stale result"):
            fit.check(*config, {})
        clone = fit.restore(*config, stamp, epoch)
        self.assertFalse(clone.training)
        torch.testing.assert_close(m.predict(clone, self.rgb), p)
        path.write_bytes(b"different")
        with self.assertRaisesRegex(ValueError, "Checkpoint changed"):
            fit.check(*config, stamp)
        with patch.object(fit.base, "load_file", side_effect=AssertionError):
            with self.assertRaisesRegex(ValueError, "Different selected model"):
                fit.restore(*config, stamp, epoch)
        valid.write_bytes(b"different")
        with self.assertRaisesRegex(ValueError, "Stale result"):
            fit.check(*config, stamp, weights=False)


if __name__ == "__main__":
    unittest.main()
