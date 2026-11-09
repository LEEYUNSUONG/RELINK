import base64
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

def register_routes(app):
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
