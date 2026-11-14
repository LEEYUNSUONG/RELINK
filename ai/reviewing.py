"""Advisory policies, separate from the existing six matching weights.

These are cosine similarities, not calibrated probabilities. A warning must
never be interpreted as proof of fraud or item ownership.
"""
import math


def advisory(photo_text, duplicates, threshold=0.15, duplicate_threshold=0.90):
    if photo_text is not None and (not math.isfinite(photo_text) or not -1 <= photo_text <= 1):
        raise ValueError('Invalid photo/text cosine')
    matches = []
    for item in duplicates:
        text, image = item['text_similarity'], item.get('image_similarity')
        if not math.isfinite(text) or not 0 <= text <= 1:
            raise ValueError('Invalid duplicate text similarity')
        if image is not None and (not math.isfinite(image) or not 0 <= image <= 1):
            raise ValueError('Invalid duplicate image similarity')
        value = text if image is None else text * 0.7 + image * 0.3
        if value >= duplicate_threshold:
            matches.append(dict(item, similarity=round(value, 4)))
    return dict(
        status='NO_PHOTO' if photo_text is None else ('CHECK_DESCRIPTION' if photo_text < threshold else 'REVIEWED'),
        photo_text_similarity=photo_text,
        photo_text_threshold=threshold,
        duplicate_threshold=duplicate_threshold,
        duplicates=sorted(matches, key=lambda x: (-x['similarity'], x['id'])),
        advisory_only=True,
        message='사진과 설명을 다시 확인해주세요.' if photo_text is not None and photo_text < threshold else 'AI 참고 결과입니다. 사진과 설명의 일치나 소유권을 보증하지 않습니다.',
    )
