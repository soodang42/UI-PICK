"""Per-component geometry and repetition priors, conditional on using the component."""
import json
from math import exp
from pathlib import Path

from .affordance import signals

MODEL = json.loads(Path(__file__).with_suffix('.json').read_text(encoding='utf8'))


def predict(text: str) -> dict[str, dict[str, float]]:
    """Return normalized geometry and P(at least two | present), never screen copy."""
    active = signals(text)
    indices = [i for i, key in enumerate(MODEL['signals']) if key in active]
    result = {}
    for part, model in MODEL['models'].items():
        if indices:
            values = [base + sum(weights[i] for i in indices)
                      for base, weights in zip(model['intercept'], model['weights'])]
            values[4] = 1/(1 + exp(-values[4]))
        else:
            # A task without known signals gets the training prior, not an extrapolation.
            values = list(model['prior'])
        for i in (0, 1):
            values[i] = max(0., min(1., values[i]))
            half = values[i]/2
            values[i+2] = max(half, min(1.-half, values[i+2]))
        result[part] = dict(zip(MODEL['values'], values))
    return result
