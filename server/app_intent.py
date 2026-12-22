"""Shared with the client. Check the destination, not every mention of the web."""
import json
from pathlib import Path
import re
import unicodedata


_patterns = json.loads(Path(__file__).with_suffix(".json").read_text("utf-8"))
_ignore = re.compile(_patterns["ignore"], re.I)
_web = re.compile(_patterns["web"], re.I)


def requests_web(text: str) -> bool:
    normalized = unicodedata.normalize("NFKC", text)
    return bool(_web.search(_ignore.sub(" ", normalized)))
