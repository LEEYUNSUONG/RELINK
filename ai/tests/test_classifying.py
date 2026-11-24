import io
import json
import unittest
from threading import Lock
from types import SimpleNamespace
from fastapi import FastAPI, HTTPException, UploadFile
from classifying import ranked
from zip_routes import register_routes

class ClassifyingTest(unittest.TestCase):
    def test_application_has_one_classification_route(self):
        from app import app
        routes = [r for r in app.routes if r.path == '/classify' and 'POST' in r.methods]
        self.assertEqual(len(routes), 1)

    def setUp(self):
        app = FastAPI()
        app.state.inference_lock = Lock()
        app.state.models = SimpleNamespace(
            encode_image=lambda data: [1., 0.],
            encode_labels=lambda prompts: [[0., 1.], [1., 0.]])
        register_routes(app)
        self.app = app
        self.classify = next(r.endpoint for r in app.routes if r.path == "/classify")
        self.labels = [dict(category='전자기기', subcategory='휴대폰', prompt='a smartphone'),
                       dict(category='의류·잡화', subcategory='지갑', prompt='a wallet')]
        self.colors = [dict(subcategory='흰색', prompt='white'), dict(subcategory='검정', prompt='black')]

    def call(self, categories=None):
        return self.classify(image=UploadFile(io.BytesIO(b'test'), filename='test.jpg'),
                             categories=json.dumps(self.labels if categories is None else categories),
                             colors=json.dumps(self.colors))

    def test_contract_uses_model_ranking_and_exact_code_names(self):
        d = self.call()
        self.assertEqual((d['category'], d['subcategory'], d['color']), ('의류·잡화', '지갑', '검정'))
        self.assertFalse(d['calibrated'])
        self.assertEqual(d['categoryAlternatives'][0]['subcategory'], '휴대폰')

    def test_invalid_labels_rejected(self):
        for value in [[], {}, [{'subcategory': '지갑'}]]:
            with self.assertRaises(HTTPException) as caught:
                self.call(value)
            self.assertEqual(caught.exception.status_code, 422)

    def test_model_hints_require_product_opt_in_and_never_verify_identity(self):
        self.labels = [dict(category='도서·문구', subcategory='전공책', prompt='a book'),
                       dict(category='디지털·가전', subcategory='이어폰', prompt='wireless earbuds')]
        self.app.state.models.encode_labels = lambda prompts: [[0., 1.]] + [[1., 0.]] * (len(prompts)-1)
        generic = self.call()
        self.assertEqual(generic['modelCandidates'], [])
        candidate = self.classify(image=UploadFile(io.BytesIO(b'test'), filename='test.jpg'),
                                  categories=json.dumps(self.labels), colors=json.dumps(self.colors),
                                  recommend_models=True)
        self.assertEqual(candidate['subcategory'], '이어폰')
        self.assertEqual(len(candidate['modelCandidates']), 5)
        self.assertTrue(candidate['modelConfirmationRequired'])
        self.assertFalse(candidate['calibrated'])

    def test_extra_product_photo_is_combined_without_changing_lost_item_contract(self):
        self.labels = [dict(category='도서·문구', subcategory='전공책', prompt='a book'),
                       dict(category='디지털·가전', subcategory='이어폰', prompt='wireless earbuds')]
        self.app.state.models.encode_labels = lambda prompts: [[0., 1.]] + [[1., 0.]] * (len(prompts)-1)
        combined = self.classify(image=UploadFile(io.BytesIO(b'first'), filename='one.jpg'),
                                 categories=json.dumps(self.labels), colors=json.dumps(self.colors),
                                 recommend_models=True,
                                 photos=[UploadFile(io.BytesIO(b'second'), filename='two.jpg')])
        self.assertEqual(combined['imagesAnalyzed'], 2)
        self.assertEqual(len(combined['modelCandidates']), 5)

    def test_signed_similarity_is_preserved(self):
        self.assertEqual(ranked([{'prompt': 'x'}], [[-1., 0.]], [1., 0.])[0]['confidence'], -100)

    def test_bad_image_rejected(self):
        def invalid(data):
            raise ValueError('Invalid image')
        self.app.state.models.encode_image = invalid
        with self.assertRaises(HTTPException) as caught:
            self.call()
        self.assertEqual(caught.exception.status_code, 422)
