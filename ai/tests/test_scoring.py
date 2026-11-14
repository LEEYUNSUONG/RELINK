import unittest
from scoring import score, cosine, image_cosine, signed_cosine

CONFIG = dict(name_weight=25, place_weight=20, date_weight=20, category_weight=15,
              color_weight=10, description_weight=10, max_days=30)
ITEM = dict(occurred_on='2026-01-01', place=dict(building='A', floor_no=1), category_code='E', color_code='BLACK')

class ScoringTest(unittest.TestCase):
    def test_exact(self):
        r = score(ITEM, ITEM, CONFIG, 1, 1, 0.9)
        self.assertEqual(r['score'], 100)
        self.assertEqual(r['image_score'], 90)
    def test_image_does_not_change_existing_weights(self):
        self.assertEqual(score(ITEM, ITEM, CONFIG, .5, .2, .1)['score'], score(ITEM, ITEM, CONFIG, .5, .2, .9)['score'])
    def test_time_and_floor(self):
        other = dict(ITEM, occurred_on='2026-01-31', place=dict(building='A', floor_no=2))
        self.assertEqual(score(ITEM, other, CONFIG, 1, 1)['score'], 74)
    def test_invalid_dates(self):
        for d in ['2025-12-31','2026-02-01']:
            with self.assertRaises(ValueError): score(ITEM, dict(ITEM, occurred_on=d), CONFIG, 1, 1)
    def test_invalid_weights(self):
        with self.assertRaises(ValueError): score(ITEM, ITEM, dict(CONFIG, name_weight=50), 1, 1)
    def test_cosine(self):
        self.assertEqual(cosine([1,0],[1,0]),1)
        self.assertEqual(cosine([1,0],[-1,0]),0)
        with self.assertRaises(ValueError): cosine([0],[1])
    def test_nan_embedding_is_rejected(self):
        for f in (cosine, signed_cosine):
            with self.assertRaises(ValueError): f([float('nan'),1],[1,0])
    def test_signed_cosine_keeps_sign(self):
        self.assertEqual(signed_cosine([1,0],[-1,0]),-1)
    def test_bad_image_does_not_abort_comparison(self):
        def broken(_): raise ValueError('Invalid or oversized image')
        self.assertIsNone(image_cosine(broken, 'a', 'b'))
        self.assertIsNone(image_cosine(broken, 'a', None))
        self.assertEqual(image_cosine(lambda _: [1,0], 'a', 'b'), 1)

if __name__ == '__main__': unittest.main()
