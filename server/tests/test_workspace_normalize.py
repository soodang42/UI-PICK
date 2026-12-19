"""Offline normalization checks. No network requests or provider fixtures."""
import unittest

from server.composition import LAYOUT, valid_art, valid_workspace
from server.workspace_normalize import normalize_artwork, normalize_layout


class NormalizeTests(unittest.TestCase):
    def test_complex_mark_curve_fits_in_600_characters(self):
        lines = normalize_layout(["0|stage||", "1|mark||shape=path d=m1 1" + "h1" * 42])
        self.assertGreater(len(lines[1]), 220)
        self.assertLessEqual(len(lines[1]), 600)
        self.assertTrue(valid_workspace(lines))

    def test_toolbar_lifted_out_of_stage_with_its_children(self):
        rows = ["0|stage||", "1|mark||shape=line", "1|row||", "2|range|높이|key=h", "1|save|저장|key=log", "0|log||key=log"]
        fixed = normalize_layout(rows)
        self.assertTrue(valid_workspace(fixed))
        self.assertEqual([x[0] for x in fixed], list("010100"))

    def test_named_pigments_only(self):
        prefix = "1|pick|색|key=inkColor value=#445566"
        row = prefix + "|파랑 #5577EE|잉크 #445566"
        self.assertEqual(normalize_layout([row]), [prefix + " choices=파랑 #5577EE,잉크 #445566"])
        invalid = row + "|other=value"
        self.assertEqual(normalize_layout([invalid]), [invalid])

    def test_repeated_offsets(self):
        rows = ["0|stage||", "1|mark||shape=line repeat=6 dx=0 gap:1:3"]
        self.assertIn("dx=0 dy=gap:1:3", normalize_layout(rows)[1])
        self.assertEqual(normalize_layout([rows[0], "1|mark||shape=line dx=0 gap:1:3"])[1],
                         "1|mark||shape=line dx=0 gap:1:3")

    def test_axis_named_like_a_channel(self):
        lines = normalize_layout(["1|stage||fields=u,v", "2|mark||shape=text x: u:18:302 y: v:18:172 text=✦"])
        self.assertEqual(lines[-1], "2|mark||shape=text x=u:18:302 y=v:18:172 text=✦")
        self.assertTrue(valid_workspace(lines))

    def test_path_geometry(self):
        for path, absolute in [
            ("m5,10 10,-5 1,2h2 3V10v-8z", "M5 10L15 5L16 7L18 7L21 7L21 10L21 2Z"),
            ("M5 9H8V4Zl1-2m-1 2", "M5 9L8 9L8 4ZL6 7M5 9"),
            ("m.1.2l+.2-.1q1.1 0 0 1", "M0.1 0.2L0.3 0.1Q1.4 0.1 0.3 1.1"),
            ("M1 1c1,2 3,4 5,6s1 1 3 3 1 2 3 4", "M1 1C2 3 4 5 6 7C8 9 7 8 9 10C11 12 10 12 12 14"),
            ("M4 5S2 3 4 5L6 7s1 1 2 2", "M4 5C4 5 2 3 4 5L6 7C6 7 7 8 8 9"),
            ("M 8 94 Q 44 18 89 54 T 172 39 Q 224 8 309 47", "M8 94Q44 18 89 54Q134 90 172 39Q224 8 309 47"),
            ("m1 2q3 4 7 8t3 5 7-1", "M1 2Q4 6 8 10Q12 14 11 15Q10 16 18 14"),
            ("M0 1C2 3 4 5 6 7T8 9S2 3 4 5", "M0 1C2 3 4 5 6 7Q6 7 8 9C8 9 2 3 4 5"),
            ("M1 2Q3 4 5 6Zt3 4", "M1 2Q3 4 5 6ZQ1 2 4 6"),
            ("M 2 3 Q 3 4 4 5 Z", "M 2 3 Q 3 4 4 5 Z"),
        ]:
            with self.subTest(path=path):
                src = ["0|stage|무대|fields=x,y",
                       f"1|mark|별|shape=path d={path} fill=#abc key=star value=2 active=#F0f"]
                out = normalize_layout(src)
                self.assertEqual(out[1], f"1|mark|별|shape=path d={absolute} fill=#aabbcc key=star value=2 active=#FF00ff")
                self.assertTrue(valid_workspace(out))
                self.assertEqual(normalize_layout(out), out)
                art = normalize_artwork(["motion|x|90|rise", "none|#abc|1|" + path])
                self.assertEqual(art, ["motion|x|90|rise", "none|#aabbcc|1|" + absolute])
                self.assertTrue(valid_art(art[1]))

    def test_recover_caption_and_mark_depth_keep_state(self):
        src = ["0|col||", "1|stage|편집|fields=x,y bg=#abc", "1|mark||shape=rect x=x y=y",
               "2|text|시간 →|size=12 fg=#F00 when=edit:1", "3|mark||shape=ellipse x=55 y=30 key=pin value=2",
               "2|text|시간 단위|", "1|range|시간|key=x value=20", "1|save|남기기|key=log fields=x,y"]
        out = normalize_layout(src)
        self.assertEqual(out, [src[0], "1|stage|편집|fields=x,y bg=#aabbcc", "2" + src[2][1:],
                               "2" + src[4][1:], "1|text|시간 →|size=12 fg=#FF0000 when=edit:1",
                               "1|text|시간 단위|", *src[6:]])
        self.assertEqual(len(src), len(out))
        self.assertTrue(valid_workspace(out))
        self.assertEqual(normalize_layout(out), out)

    def test_unambiguous_missing_and_trailing_separators(self):
        src = ["0|stage|h=220", "1|mark|shape=rect fill=#abc", "0|text|오늘의 기록",
               "0|check|직접 설정|key=day||", "0|input|색 이름|key=shade value=#F00", "0|text|#abc||"]
        out = normalize_layout(src)
        self.assertEqual(out, ["0|stage||h=220", "1|mark||shape=rect fill=#aabbcc", "0|text|오늘의 기록|",
                               "0|check|직접 설정|key=day", src[4], "0|text|#abc|"])
        self.assertTrue(all(LAYOUT.fullmatch(line) for line in out))
        self.assertTrue(valid_workspace(out))

    def test_unsafe_or_ambiguous_data_is_not_repaired(self):
        for path in ["m0 1 2", "M0 1 H", "m1,,2", "m1 2Z2", "m1,2,", "m1,2a4 5 0 0 0 2 3",
                     "M0 1T4", "M0 0Q-900 0 600 5T10 50", "M1 2t3 4 <text>",
                     "m5 5L8 9 url(x)", "m900 5 h100", "M1 2h4 garbage", "m1 1" + "h1" * 132]:
            items = ["0|stage||", "1|mark||shape=path d=" + path]
            with self.subTest(path=path):
                self.assertEqual(normalize_layout(items), items)
                self.assertFalse(valid_workspace(normalize_layout(items)))
        for line in ["0|text|<script>", "0|text|person@example.org", "0|text|설명|fg=#abc|key=secret",
                     "0|mark||shape=path d=m1 1l2 2 url(x)", "0|range|key=x"]:
            self.assertEqual(normalize_layout([line]), [line])
        for items in [["0|stage||", "1|range|번호|key=x"],
                      ["0|stage||", "1|mark||shape=rect", "0|text|설명|", "1|mark||shape=line"]]:
            self.assertFalse(valid_workspace(normalize_layout(items)))
