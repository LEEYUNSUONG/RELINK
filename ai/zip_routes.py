import base64
import json
import io
from PIL import Image
from fastapi import File, Form, UploadFile, HTTPException
from pydantic import BaseModel, Field
from scoring import cosine, signed_cosine

def encoded(file):
    data = file.file.read(5*1024*1024+1)
    if len(data)>5*1024*1024:
        raise HTTPException(400, '5MB 이하 이미지를 선택해주세요.')
    return base64.b64encode(data).decode('ascii')

class Document(BaseModel):
    id: int
    text: str = Field(min_length=1, max_length=6000)
class RankInput(BaseModel):
    query: str = Field(min_length=1, max_length=2000)
    documents: list[Document] = Field(max_length=200)

def detect_model_number(encoded_images):
    """Optional local OCR; missing Tesseract never blocks image classification."""
    from product_models import find_model_number
    try:
        import pytesseract
        import shutil
        if not shutil.which('tesseract') and not getattr(pytesseract.pytesseract, 'tesseract_cmd', None):
            return None
        for value in encoded_images:
            try:
                with Image.open(io.BytesIO(base64.b64decode(value))) as photo:
                    photo.thumbnail((1600, 1600))
                    found = find_model_number(pytesseract.image_to_string(photo.convert('RGB'), config='--psm 11'))
                    if found:
                        return found
            except (OSError, ValueError, RuntimeError, pytesseract.TesseractNotFoundError):
                continue
    except (ImportError, OSError):
        pass
    return None


def register_routes(app):
    @app.post('/classify')
    def classify(image: UploadFile=File(...), categories: str=Form(...), colors: str=Form(...), recommend_models: bool=Form(False), photos: list[UploadFile] | None=File(None)):
        from classifying import ranked
        try:
            groups = [json.loads(categories), json.loads(colors)]
            for labels in groups:
                if not isinstance(labels, list) or not 1 <= len(labels) <= 100:
                    raise ValueError('Invalid classifier labels')
                if any(not isinstance(x, dict) or not isinstance(x.get('prompt'), str)
                       or not 1 <= len(x['prompt']) <= 300 or not x.get('subcategory') for x in labels):
                    raise ValueError('Invalid classifier label')
            m = app.state.models
            encoded_images = [encoded(image)]
            if recommend_models is True and isinstance(photos, list):
                if len(photos) > 2:
                    raise ValueError('Too many extra product photos')
                encoded_images.extend(encoded(photo) for photo in photos)
            with app.state.inference_lock:
                vectors = [m.encode_image(value) for value in encoded_images]
                vector = vectors[0]
                if len(vectors) > 1:
                    # Keep the primary photo dominant; extra angles help disambiguate.
                    weight = 0.4 / (len(vectors) - 1)
                    vector = [0.6 * x + weight * sum(other[i] for other in vectors[1:])
                              for i, x in enumerate(vectors[0])]
                category_rows = ranked(groups[0], m.encode_labels(tuple('A photo of ' + x['prompt'] + '.' for x in groups[0])), vector)
                color_rows = ranked(groups[1], m.encode_labels(tuple('A photo of an object whose main color is ' + x['prompt'] + '.' for x in groups[1])), vector)
                c, color = category_rows[0], color_rows[0]
                model_rows = []
                if recommend_models is True:
                    from product_models import suggest_models
                    model_rows = suggest_models(c['category'], c['subcategory'], m.encode_labels, vector)
            identified = detect_model_number(encoded_images) if recommend_models is True else None
            return dict(available=True, category=c['category'], subcategory=c['subcategory'],
                        color=color['subcategory'], categoryConfidence=c['confidence'], colorConfidence=color['confidence'],
                        categoryAlternatives=[dict(category=x['category'], subcategory=x['subcategory'], confidence=x['confidence']) for x in category_rows[1:3]],
                        colorAlternatives=[dict(color=x['subcategory'], confidence=x['confidence']) for x in color_rows[1:3]],
                        modelCandidates=model_rows, modelConfirmationRequired=bool(model_rows),
                        detectedModel=identified, imagesAnalyzed=len(encoded_images),
                        model='google/siglip2-base-patch16-224', calibrated=False,
                        message='사진으로 분류와 색상을 자동 입력했어요. 관련성 점수는 정확도나 확률이 아니며, 다른 물건이나 배경색을 인식할 수 있으니 확인 후 수정해주세요.')
        except (ValueError, TypeError, KeyError) as e:
            raise HTTPException(422, str(e)) from e

    @app.post('/check')
    def check(image: UploadFile=File(...), text: str=Form(...)):
        if not 1<=len(text.strip())<=3200:
            raise HTTPException(400,'물건명과 설명을 입력해주세요.')
        m=app.state.models
        try:
            with app.state.inference_lock, m.torch.inference_mode():
                vector=m.encode_image(encoded(image))
                inputs=m.processor(text=text,padding='max_length',truncation=True,max_length=64,return_tensors='pt').to(m.device)
                caption=m.image.get_text_features(**inputs)[0].float().cpu().tolist()
                value=signed_cosine(vector,caption)
        except ValueError as e:
            raise HTTPException(422,str(e)) from e
        return dict(available=True,model='google/siglip2-base-patch16-224',compatibility=value,score=round(max(0,value)*100,1),threshold=0.15,status='CHECK_DESCRIPTION' if value<0.15 else 'REVIEWED',calibrated=False,message='사진과 설명의 관련성이 낮을 수 있어요. 사진과 물건명을 다시 확인해주세요.' if value<0.15 else '사진·설명 비교를 완료했어요. 점수는 관련성 참고값이며 일치 확률이 아닙니다.')

    @app.post('/embedding')
    def embedding(image: UploadFile=File(...)):
        try:
            with app.state.inference_lock:
                return dict(model='google/siglip2-base-patch16-224',vector=app.state.models.encode_image(encoded(image)))
        except ValueError as e:
            raise HTTPException(422,str(e)) from e

    @app.post('/rank')
    def rank(body: RankInput):
        m=app.state.models
        q=m.encode_text(body.query)
        items=[dict(id=d.id,score=cosine(q,m.encode_text(d.text))) for d in body.documents]
        return dict(model='BAAI/bge-m3',items=sorted(items,key=lambda x:x['score'],reverse=True))
