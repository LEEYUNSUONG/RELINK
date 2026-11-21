import unittest

from product_models import PRODUCT_FAMILIES, suggest_models, find_model_number


class ProductModelSuggestionsTest(unittest.TestCase):
    def test_only_supported_product_family_is_suggested(self):
        called = False

        def encode(prompts):
            nonlocal called
            called = True
            return []

        self.assertEqual(suggest_models('도서·문구', '전공책', encode, [1.0, 0.0]), [])
        self.assertFalse(called)

    def test_exact_model_numbers_are_recognized_without_guessing(self):
        self.assertEqual(find_model_number('Model A3053')['name'], '애플 에어팟 4')
        self.assertEqual(find_model_number('A3056')['name'], '애플 에어팟 4 ANC')
        self.assertEqual(find_model_number('A3063')['name'], '애플 에어팟 프로 3')
        self.assertIsNone(find_model_number('A9999'))
        self.assertIsNone(find_model_number('serial B3053'))

    def test_result_is_ranked_but_not_claimed_as_verified(self):
        family = PRODUCT_FAMILIES[('디지털·가전', '이어폰')]

        def encode(prompts):
            self.assertEqual(len(prompts), len(family))
            return [[1.0, 0.0] if i == 0 else [0.0, 1.0] for i, _ in enumerate(prompts)]

        rows = suggest_models('디지털·가전', '이어폰', encode, [1.0, 0.0])
        self.assertEqual(rows[0]['name'], '삼성 갤럭시 버즈2 프로')
        self.assertEqual(rows[0]['similarity'], 100.0)
        self.assertEqual(len(rows), 5)
        self.assertNotIn('verified', rows[0])


if __name__ == '__main__':
    unittest.main()
