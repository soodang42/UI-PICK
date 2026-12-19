import unittest
from types import SimpleNamespace

from server.palette import harmonize, screen
from server.visual import profiles


def example():
    rows = [
        "0|col||bg=#B65B37",
        "1|badge|편집|bg=#FF00FF",
        "1|save|보관|bg=#33FF00",
        "1|button|기록 삭제|bg=#B00022",
        "1|stage||bg=#F5CF00",
        "2|mark||shape=circle fill=#6633FF",
        "1|swatch||bg=#B65B37",
        "1|input|작품 이름|key=piece value=#B65B37",
    ]
    block = SimpleNamespace(kind="layout", items=rows)
    return SimpleNamespace(bg="#B65B37", ink="#0011AA", accent="#33FF00",
                           pages=[SimpleNamespace(blocks=[block])]), rows


class PaletteTests(unittest.TestCase):
    def test_tone_down_panels_and_align_controls_but_keep_content(self):
        variant, rows = example()
        before = rows.copy()
        harmonize(variant, "인쇄판을 다듬는 작업실")
        self.assertNotEqual(variant.bg, "#B65B37")
        self.assertNotEqual(variant.accent, "#33FF00")
        self.assertIn(variant.bg, rows[0])
        for n in (1, 2):
            self.assertIn(variant.accent, rows[n])
        self.assertEqual(rows[3:], before[3:])

    def test_explicit_palette_takes_priority(self):
        for text in ("네온 그린", "#FFAA00", "보라색과 흰색", "pastel pink", "흑백 사진집"):
            variant, rows = example()
            before = rows.copy()
            harmonize(variant, text)
            self.assertEqual(rows, before)
            self.assertEqual(variant.accent, "#33FF00")

    def test_no_mandatory_hues_in_reference_profile(self):
        self.assertTrue(all("강조색 후보" not in item for item in profiles("신발 가게")))
        for bg in ("#111827", "#f6f5f2", "#000000", "#FFFFFF"):
            self.assertEqual(screen(bg), bg)
