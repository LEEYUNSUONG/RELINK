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
from scoring import cosine, score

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

@asynccontextmanager
async def lifespan(app):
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
            image = None
            if a['image_base64'] and b['image_base64']:
                image = cosine(m.encode_image(a['image_base64']), m.encode_image(b['image_base64']))
        result = score(a, b, body.config, name, description, image)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e
    result['model_version'] = f'{TEXT_MODEL};{IMAGE_MODEL};six-weights-v1'
    return result
