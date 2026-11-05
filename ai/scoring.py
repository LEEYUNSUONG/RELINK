"""Existing six weights are preserved; image similarity is reported separately."""
from datetime import date
import math


def cosine(a, b):
    norm = math.sqrt(sum(x*x for x in a) * sum(y*y for y in b))
    if not norm or len(a) != len(b):
        raise ValueError('Invalid embedding')
    return max(0.0, min(1.0, sum(x*y for x, y in zip(a, b))/norm))


def score(lost, found, config, name, description, image=None):
    days = (date.fromisoformat(found['occurred_on']) - date.fromisoformat(lost['occurred_on'])).days
    maximum = int(config['max_days'])
    if maximum <= 0 or not 0 <= days <= maximum:
        raise ValueError('Outside candidate date window')
    a, b = lost['place'], found['place']
    location = 1.0 if a == b else (0.7 if a['building'] == b['building'] else 0.0)
    components = dict(name=name, description=description, place=location,
                      date=1-days/maximum,
                      category=1.0 if lost['category_code'] == found['category_code'] else 0.5,
                      color=1.0 if lost['color_code'] == found['color_code'] else 0.0)
    weights = [float(config[k+'_weight']) for k in components]
    if any(w < 0 or not math.isfinite(w) for w in weights) or abs(sum(weights)-100) > 1e-6:
        raise ValueError('Weights must be nonnegative and sum to 100')
    if any(not math.isfinite(v) or not 0 <= v <= 1 for v in components.values()):
        raise ValueError('Invalid similarity')
    return dict(score=round(sum(v*float(config[k+'_weight']) for k, v in components.items()), 4),
                image_score=None if image is None else round(image*100, 4), components=components)
