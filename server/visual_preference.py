"""Aggregate learned geometry and control-role preferences, no source UI."""
import json
import math
import random
import re
from pathlib import Path

FILE=Path(__file__).with_suffix('.json')
MODEL=json.loads(FILE.read_text(encoding='utf8')) if FILE.exists() else {}


def logit(model,features):
    return model['bias']+sum(w*v for w,v in zip(model['weights'],features,strict=True))


def control_features(width,height):
    return [math.log(max(1,width)/max(1,height))]


def label_probability(width,height=52):
    if not MODEL.get('role'):
        return 0.
    role=logit(MODEL['role'],control_features(width,height))
    if MODEL.get('review'):
        # Difference in log odds for the same scene with and without a
        # captionless graphic of this extent. Not a causal effect estimate.
        role+=logit(MODEL['review'],[0])-logit(MODEL['review'],[width/360])
    return 1/(1+math.exp(-role))


def graphic_needed(brief,sketch,row,action_width=0):
    # Same probability distribution on retries. A small tool may still have
    # a unique glyph. Normal layers are always allowed to contain icons.
    if re.search(r"(전용|특수|직접 그린|맞춤|커스텀)\s*(조작부|도구|컨트롤)|custom control",brief,re.I):
        return True
    seed=json.dumps([brief,sketch.subject,sketch.snapshot],ensure_ascii=False)
    # The estimated slot can be narrow while the action the planner studied
    # is wide. Require a captionless drawing only when both estimates allow it.
    return random.Random(seed).random()>=label_probability(max(row[-1],action_width))
