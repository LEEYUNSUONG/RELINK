"""Zero-shot label ranking. Similarity scores are not probabilities."""
from scoring import signed_cosine

def ranked(labels, vectors, image):
    if not labels or len(labels) != len(vectors):
        raise ValueError('Invalid classifier labels')
    return sorted(
        [dict(label, confidence=round(signed_cosine(image, vector) * 100, 1))
         for label, vector in zip(labels, vectors)],
        key=lambda row: row['confidence'], reverse=True)
