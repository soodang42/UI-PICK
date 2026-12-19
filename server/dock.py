"""Small CPU predictor. A dock estimate never creates or removes a destination."""
import json
from pathlib import Path

from .affordance import signals


MODEL = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf-8"))


def predict(text: str) -> dict[str, float]:
    """Predict row density, outer-center span and probabilities of labels/size contrast."""
    actions = signals(text)
    active = [i for i, action in enumerate(MODEL["actions"]) if action in actions]
    if not active:
        return dict(zip(MODEL["targets"], MODEL["prior"]))
    prediction = {}
    for name, bias, weights in zip(MODEL["targets"], MODEL["bias"], MODEL["weights"]):
        score = bias + sum(weights[i] for i in active)
        prediction[name] = round(min(1., max(0., score)), 7)
    return prediction
