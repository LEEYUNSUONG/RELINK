import unittest
from reviewing import advisory

class ReviewTest(unittest.TestCase):
    def test_missing_photo_is_not_a_mismatch(self):
        self.assertEqual(advisory(None,[])['status'],'NO_PHOTO')
    def test_weak_alignment_warns_without_blocking(self):
        r=advisory(.10,[])
        self.assertEqual(r['status'],'CHECK_DESCRIPTION')
        self.assertTrue(r['advisory_only'])
    def test_duplicates_are_ranked(self):
        r=advisory(.25,[dict(id=1,text_similarity=1.,image_similarity=1.),dict(id=2,text_similarity=.3),dict(id=3,text_similarity=.95)])
        self.assertEqual([x['id'] for x in r['duplicates']],[1,3])
    def test_bad_value_rejected(self):
        with self.assertRaises(ValueError): advisory(float('nan'),[])
