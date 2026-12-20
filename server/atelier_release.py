"""Serve an independently evaluated snapshot alongside the daily model.

A release is a reviewed repository artifact. No local runner can write to the
running service or replace the GitHub-authenticated snapshot.
"""
from functools import lru_cache
import json
from pathlib import Path

from . import atelier_online as online


@lru_cache(maxsize=1)
def approved():
    file = Path(__file__).with_name("atelier_release.json")
    if not file.is_file():
        return None
    try:
        packet=json.loads(file.read_bytes())
        if online.improved(None,packet):
            return packet
    except (ValueError,OSError,TypeError):
        pass
    return None


def combine(current,release):
    if not release:
        return current
    if not current:
        return release
    # Never undo the daily team's gains on any calibration family. Preserve
    # the exact trained evidence; never mix across fields of the same group.
    old=online.losses(current["rows"])
    new=online.losses(release["rows"])
    changed={k for group,names in online.benchmark()["groups"].items()
             if new[group]<old[group]-1e-7 for k in names}
    if not changed:
        return current
    rows=[release["rows"][i] if k in changed else current["rows"][i]
          for i,(k,_) in enumerate(online.ROWS)]
    return dict(release,rows=rows)


def for_request(models):
    release=approved()
    if release is None:
        return models
    prior=models or {}
    return {**prior,"atelier":combine(prior.get("atelier"),release)}
