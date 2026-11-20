"""Controlled COIL-20 ranking comparison with deliberately tied metadata scores."""
import json,pathlib,math
ROOT=pathlib.Path(__file__).resolve().parents[1]
folder=ROOT/'.local/real-benchmark/coil20'
data=json.loads((folder/'embeddings.json').read_text())
def cosine(a,b):
 x=data[a]['vector'];y=data[b]['vector'];return sum(u*v for u,v in zip(x,y))/(math.sqrt(sum(u*u for u in x))*math.sqrt(sum(v*v for v in y)))
rows=[]
for obj in range(1,21):
 for view in [9,18,36]:
  q=f'images/obj{obj}__{view}.png'
  # Every candidate has the same six-factor score (60) in this controlled test.
  candidates=[]
  for candidate in range(1,21):
   image=cosine(q,f'images/obj{candidate}__0.png')*100
   rank=round(.75*60+.25*max(0,min(100,(image-50)*2)),2)
   candidates.append((candidate,rank))
  ranked=sorted(candidates,key=lambda x:x[1],reverse=True)
  rows.append(dict(objectId=obj,view=view,oldTop1=1,newTop1=ranked[0][0],oldCorrect=obj==1,newCorrect=ranked[0][0]==obj))
old=sum(r['oldCorrect'] for r in rows);new=sum(r['newCorrect'] for r in rows)
out=ROOT/'docs';out.mkdir(exist_ok=True)
text=f'''# 사진 추천 점수 통제 실험

COIL-20 실제 물건 20개, 질의 사진 60장, 후보 20개. 기존 SigLIP2 임베딩을 사용했다.
모든 후보의 6항목 기본 점수를 동일하게 60으로 둔 통제 실험이다. 날짜·장소를 실제 자료처럼 만들어내지 않았다.

- 기존 점수만 사용: 모든 후보 동점. 물건 번호순으로 동점을 처리하면 {old}/60 ({old/60:.1%}).
- 새 추천 점수: 기본 점수 75% + 보정한 사진 유사도 25%, {new}/60 ({new/60:.1%}).

이 결과는 메타데이터가 구분하지 못하는 상황에서 사진이 순위를 구분하는지 확인한다. 현실의 자동매칭 정확도 향상 수치가 아니다. 흑백 저해상도 실험실 사진이며, 실제 분실 날짜·장소·글은 제공되지 않는다. 사진 점수와 가중치는 이 결과를 최대화하도록 조정하지 않았다.

원본: https://www.cs.columbia.edu/CAVE/software/softlib/coil-20.php
'''
(out/'PHOTO_RANKING_VALIDATION.md').write_text(text,encoding='utf-8')
(folder/'ranking-policy-results.json').write_text(json.dumps(rows,indent=2));print(text)
