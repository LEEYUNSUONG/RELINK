"""Curated, optional model-name hints for marketplace photos.

These are zero-shot text/image similarities, not verified product IDs.
Keep candidates narrow and require the seller to choose before a model is named.
"""

from classifying import ranked


# The first iteration covers earphones. Other product families can be added only
# after they have useful, distinguishable candidates and evaluation photos.
PRODUCT_FAMILIES = {
    ('디지털·가전', '이어폰'): (
        ('삼성 갤럭시 버즈2 프로', 'Samsung Galaxy Buds2 Pro wireless earbuds, compact stemless earbuds in a rounded square charging case, available in bora purple'),
        ('삼성 갤럭시 버즈2', 'Samsung Galaxy Buds2 wireless earbuds, small oval stemless earbuds in a rounded square two-tone charging case'),
        ('삼성 갤럭시 버즈 프로', 'Samsung Galaxy Buds Pro wireless earbuds, shiny rounded stemless earpieces and a small square charging case'),
        ('삼성 갤럭시 버즈 FE', 'Samsung Galaxy Buds FE wireless earbuds, stemless earbuds with visible wing tips and a small rounded square case'),
        ('삼성 갤럭시 버즈3 프로', 'Samsung Galaxy Buds3 Pro wireless earbuds, angular blade-shaped stems and a charging case with a transparent lid'),
        ('삼성 갤럭시 버즈3', 'Samsung Galaxy Buds3 wireless earbuds, silver or white earbud stems and a case with a transparent lid'),
        ('삼성 갤럭시 버즈 라이브', 'Samsung Galaxy Buds Live wireless earbuds, unusual bean-shaped glossy earpieces in an oval charging case'),
        ('삼성 갤럭시 버즈 플러스', 'Samsung Galaxy Buds Plus stemless wireless earbuds and a pill-shaped charging case'),
        ('애플 에어팟 프로', 'Apple AirPods Pro white wireless in-ear earbuds with short stems and silicone ear tips in a white charging case'),
        ('애플 에어팟', 'Apple AirPods white wireless earbuds with long white stems and no silicone ear tips in a white charging case'),
        ('소니 WF-1000XM5', 'Sony WF-1000XM5 premium wireless in-ear earbuds, rounded black or silver stemless earpieces in an oval case'),
        ('소니 WF-1000XM4', 'Sony WF-1000XM4 wireless in-ear earbuds, chunky rounded black or silver earpieces in an oval case'),
        ('보스 QC 울트라 이어버드', 'Bose QuietComfort Ultra wireless earbuds, rounded earpieces with large stabilizing bands in a rectangular charging case'),
        ('낫싱 이어', 'Nothing Ear transparent wireless earbuds with visible inner components and stems in a transparent charging case'),
        ('JBL 무선 이어폰', 'JBL brand wireless in-ear earbuds in a small charging case'),
        ('LG 톤프리', 'LG TONE Free wireless earbuds with short stems in a round charging case'),
    ),
}


def suggest_models(category, subcategory, encode_labels, image_vector, limit=3):
    """Return seller-selectable candidates; similarity is NOT a probability."""
    family = PRODUCT_FAMILIES.get((category, subcategory), ())
    if not family:
        return []
    prompts = tuple(f'A product photo of {description}.' for _, description in family)
    labels = [dict(name=name) for name, _ in family]
    rows = ranked(labels, encode_labels(prompts), image_vector)
    return [dict(name=row['name'], similarity=row['confidence'])
            for row in rows[:max(0, min(limit, 3))]]
