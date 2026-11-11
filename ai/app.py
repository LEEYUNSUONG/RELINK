import base64
import io
import os
from contextlib import asynccontextmanager
from functools import lru_cache
from threading import Lock
from datetime import date
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from PIL import Image, UnidentifiedImageError
from scoring import cosine, image_cosine, score, signed_cosine

TEXT_MODEL = 'BAAI/bge-m3'
IMAGE_MODEL = 'google/siglip2-base-patch16-224'
lock = Lock()
Image.MAX_IMAGE_PIXELS = 16_000_000

class Place(BaseModel):
    building: str
    floor_no: int

class Item(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1, max_length=5000)
    category_code: str
    color_code: str
    occurred_on: date
    place: Place
    image_base64: str | None = Field(default=None, max_length=7_000_000)

class Comparison(BaseModel):
    lost: Item
    found: Item
    config: dict

class Models:
    def __init__(self):
        import torch
        from transformers import AutoModel, AutoTokenizer, AutoProcessor
        self.torch = torch
        # Keep inference responsive alongside the web server on Windows laptops.
        torch.set_num_threads(min(4, os.cpu_count() or 1))
        self.device = 'cuda' if torch.cuda.is_available() else 'cpu'
        self.tokenizer = AutoTokenizer.from_pretrained(TEXT_MODEL, trust_remote_code=False)
        self.text = AutoModel.from_pretrained(TEXT_MODEL, trust_remote_code=False).to(self.device).eval()
        self.processor = AutoProcessor.from_pretrained(IMAGE_MODEL, trust_remote_code=False)
        self.image = AutoModel.from_pretrained(IMAGE_MODEL, trust_remote_code=False).to(self.device).eval()

    @lru_cache(maxsize=512)
    def encode_text(self, text):
        inputs = self.tokenizer(text, return_tensors='pt', truncation=True, max_length=512).to(self.device)
        with self.torch.inference_mode():
            vector = self.text(**inputs).last_hidden_state[:, 0]
            return vector[0].float().cpu().tolist()

    def encode_image(self, encoded):
        try:
            raw = base64.b64decode(encoded, validate=True)
            with Image.open(io.BytesIO(raw)) as image:
                if image.width * image.height > 16_000_000:
                    raise ValueError('Image too large')
                image.load()
                inputs = self.processor(images=image.convert('RGB'), return_tensors='pt').to(self.device)
        except (ValueError, OSError, UnidentifiedImageError, Image.DecompressionBombError) as e:
            raise ValueError('Invalid or oversized image') from e
        with self.torch.inference_mode():
            return self.image.get_image_features(**inputs)[0].float().cpu().tolist()

    @lru_cache(maxsize=16)
    def encode_labels(self, prompts):
        inputs = self.processor(text=list(prompts), padding='max_length',
                                truncation=True, max_length=64, return_tensors='pt').to(self.device)
        with self.torch.inference_mode():
            return self.image.get_text_features(**inputs).float().cpu().tolist()

@asynccontextmanager
async def lifespan(app):
    app.state.inference_lock = lock
    app.state.models = Models()  # Failure blocks readiness; never substitute fake embeddings.
    yield

app = FastAPI(title='RELINK AI matching', lifespan=lifespan)

@app.get('/health')
def health():
    return {'status': 'ready', 'text_model': TEXT_MODEL, 'image_model': IMAGE_MODEL}

@app.post('/compare')
def compare(body: Comparison):
    m = app.state.models
    a, b = body.lost.model_dump(mode='json'), body.found.model_dump(mode='json')
    try:
        with lock:
            name = cosine(m.encode_text(a['name']), m.encode_text(b['name']))
            description = cosine(m.encode_text(a['description']), m.encode_text(b['description']))
            image = image_cosine(m.encode_image, a['image_base64'], b['image_base64'])
        result = score(a, b, body.config, name, description, image)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e
    result['model_version'] = f'{TEXT_MODEL};{IMAGE_MODEL};six-weights-v1'
    return result

# Compatibility routes for the ZIP application's existing upload/recommendation UI.
# The matching and review implementations above are the original RELINK engine.
from zip_routes import register_routes
register_routes(app)

class ReviewCandidate(BaseModel):
    id: int
    name: str = Field(min_length=1, max_length=200)
    description: str = Field(max_length=5000)
    image_base64: str | None = Field(default=None, max_length=7_000_000)

class ReviewInput(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str = Field(max_length=5000)
    image_base64: str | None = Field(default=None, max_length=7_000_000)
    candidates: list[ReviewCandidate] = Field(default_factory=list, max_length=30)

@app.post('/review')
def review(body: ReviewInput):
    from reviewing import advisory
    m = app.state.models
    try:
        with lock:
            text = body.name + '. ' + body.description
            text_vector = m.encode_text(text)
            image = m.encode_image(body.image_base64) if body.image_base64 else None
            related = None
            if image is not None:
                # SigLIP's image/text heads share a space; BGE embeddings do not.
                inputs = m.processor(text=text, padding='max_length', truncation=True,
                                     max_length=64, return_tensors='pt').to(m.device)
                with m.torch.inference_mode():
                    caption = m.image.get_text_features(**inputs)[0].float().cpu().tolist()
                # Retain signed cosine for the image/text advisory (not a probability).
                related = signed_cosine(image, caption)
            duplicates = []
            for other in body.candidates:
                text_similarity = cosine(text_vector, m.encode_text(other.name + '. ' + other.description))
                image_similarity = None
                if image is not None and other.image_base64:
                    try:
                        image_similarity = cosine(image, m.encode_image(other.image_base64))
                    except ValueError:
                        # A corrupt older attachment must not prevent checking a new post.
                        pass
                duplicates.append(dict(id=other.id, name=other.name,
                                       text_similarity=text_similarity, image_similarity=image_similarity))
        threshold = float(os.environ.get('REVIEW_PHOTO_TEXT_THRESHOLD', '0.15'))
        duplicate_threshold = float(os.environ.get('REVIEW_DUPLICATE_THRESHOLD', '0.90'))
        if not -1 <= threshold <= 1 or not 0 <= duplicate_threshold <= 1:
            raise ValueError('Invalid review thresholds')
        result = advisory(related, duplicates, threshold, duplicate_threshold)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e
    result['model_version'] = f'{TEXT_MODEL};{IMAGE_MODEL};review-v1'
    result['candidate_limit'] = 30
    return result

