from copy import deepcopy
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import patch

from server import web_art


def brief(**options):
    return SimpleNamespace(**{"surface":"web","phase":"render","homeFirst":True,"showcase":True,
                              "text":"사진 전시 웹사이트","direction":0,**options})


class WebArtTests(TestCase):
    def test_validation(self):
        model=web_art.MODEL
        self.assertEqual(set(web_art._supported(model)),set(web_art.SIGNS))
        self.assertEqual((model["train"],model["valid"]),(955,238))
        for key in ("validation","cv"):
            for metric in ("rmse","spearman"):
                bad=deepcopy(model)
                bad["model"][key][metric]=model["base"][key][metric]
                with patch.object(web_art,"MODEL",bad):
                    self.assertEqual(web_art.guidance(brief()),"")
        self.assertFalse(web_art._supported({}))

    def test_skip_unsupported(self):
        for config in (dict(surface="app"),dict(surface="both"),dict(phase="single"),dict(homeFirst=False),
                       dict(showcase=False),dict(continuity="existing")):
            self.assertEqual(web_art.guidance(brief(**config)),"")
        bad=deepcopy(web_art.MODEL)
        bad["stable"]["shapedEdges"]["signedRange"][0]=-.05
        with patch.object(web_art,"MODEL",bad):
            self.assertEqual(web_art.guidance(brief(phase="plan")),"")

    def test_directions(self):
        variants=[web_art.guidance(brief(direction=i)) for i in range(3)]
        self.assertEqual(len(set(variants)),3)
        self.assertTrue(all("윤곽" in v and len(v)<115 for v in variants))
        self.assertIn("제목",web_art.guidance(brief(text="에세이 서재")))
        self.assertIn("추이",web_art.guidance(brief(text="대시보드")))
        self.assertNotIn("주제색",web_art.guidance(brief(text="흑백 화보")))
        self.assertNotIn("주제색",web_art.guidance(brief(tasteHints=["muted"])))
        self.assertIn("주인공",web_art.guidance(brief(phase="plan",showcase=False)))

    def test_no_untrusted_output(self):
        request=brief(text="private text",outline=SimpleNamespace(directions=["untrusted topic"]))
        answer=web_art.guidance(request)
        self.assertTrue(answer)
        self.assertNotIn("private",answer)
        self.assertNotIn("untrusted",answer)
