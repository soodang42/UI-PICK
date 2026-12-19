"""Validate where actual learned visual features are allowed into generation."""
import json
import unittest
from unittest.mock import patch

from pydantic import ValidationError

from server import critique
from server.composition import Compose, prompt
from server.tests.test_independent import BRIEF
from server.tests.test_overview import brief


def plan(**extra):
    return Compose(**{**BRIEF, "phase": "plan", "homeFirst": True, **extra})


class CritiqueTest(unittest.TestCase):
    def test_plan(self):
        data = json.loads(prompt(plan(tasteHints=["light", "warm", "warm"]))[1])
        self.assertEqual(data["taste"], ["밝은 바탕", "따뜻한 색조"])
        self.assertEqual(len(set(data["webLighting"])), 3)
        self.assertTrue(0 < len(data["review"]) <= 2)
        self.assertNotIn("taste", json.loads(prompt(plan())[1]))
        self.assertNotIn("review", json.loads(prompt(plan(homeFirst=False))[1]))

    def test_app_render(self):
        data = json.loads(prompt(brief(tasteHints=["dark"]))[1])
        self.assertNotIn("webLighting", data)
        self.assertEqual(data["taste"], ["어두운 바탕"])
        self.assertTrue(data["review"])

    def test_only_known_tags(self):
        for tags in (["arbitrary user text"], ["light", "warm", "bold", "round"]):
            with self.assertRaises(ValidationError):
                plan(tasteHints=tags)

    def test_skip_unsupported_advice(self):
        with patch.dict(critique.REVIEW, brier=1):
            self.assertEqual(critique.advice("버튼"), [])
        with patch.dict(critique.REVIEW["samples"], button=1):
            self.assertEqual(critique.advice("버튼"), [])
