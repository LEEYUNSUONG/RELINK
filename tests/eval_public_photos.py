"""Real physical-object photo benchmark; does not fabricate lost-item metadata."""
import argparse,json,pathlib,math,requests,datetime,hashlib
ROOT=pathlib.Path(__file__).resolve().parents[1]
def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--ai-url',default='http://127.0.0.1:8002');args=parser.parse_args()
 folder=ROOT/'.local/real-benchmark/coil20';manifest=json.loads((folder/'pairs.json').read_text());paths=sorted({p[k] for p in manifest['pairs'] for k in ['left','right']})
 cache=folder/'embeddings.json';vectors=json.loads(cache.read_text()) if cache.exists() else {};session=requests.Session();health=session.get(args.ai_url+'/health',timeout=15);health.raise_for_status()
 for n,path in enumerate(paths):
  data=(folder/path).read_bytes();digest=hashlib.sha256(data).hexdigest()
  if path not in vectors or vectors[path]['sha256']!=digest:
   r=session.post(args.ai_url+'/embedding',files={'image':(pathlib.Path(path).name,data,'image/png')},timeout=120);r.raise_for_status();body=r.json();v=body['vector']
   if not v or not all(math.isfinite(x) for x in v):raise ValueError('Invalid model vector')
   vectors[path]=dict(sha256=digest,model=body['model'],vector=v);cache.write_text(json.dumps(vectors))
  if (n+1)%20==0:print(f'{n+1}/{len(paths)} real photos processed',flush=True)
 def cosine(a,b):
  x=vectors[a]['vector'];y=vectors[b]['vector'];return sum(u*v for u,v in zip(x,y))/(math.sqrt(sum(u*u for u in x))*math.sqrt(sum(v*v for v in y)))
 rows=[dict(p,imageSimilarity=cosine(p['left'],p['right'])) for p in manifest['pairs']]
 ranks=[]
 for obj in range(1,21):
  for view in [9,18,36]:
   query=f'images/obj{obj}__{view}.png';rank=sorted(range(1,21),key=lambda k:cosine(query,f'images/obj{k}__0.png'),reverse=True)
   ranks.append(dict(objectId=obj,view=view,top1=rank[0],correct=rank[0]==obj))
 correct=sum(x['correct'] for x in ranks);models=sorted({vectors[p]['model'] for p in paths})
 result=dict(dataset='COIL-20',model=models,scope='Photo retrieval only, not end-to-end lost-and-found matching',physicalObjects=20,photosUsed=len(paths),labelledPairs=len(rows),queries=len(ranks),gallerySize=20,top1Correct=correct,top1Accuracy=correct/len(ranks),pairResults=rows,rankResults=ranks,evaluatedAt=datetime.datetime.now(datetime.timezone.utc).isoformat())
 (folder/'results.json').write_text(json.dumps(result,indent=2));text=f'''# 실제 물건 사진 검색 검증 결과

자료: COIL-20, Columbia University. 모델: {', '.join(models)}.

- 실제 물건 20개, 사진 {len(paths)}장 사용
- 같은 물건/다른 물건 정답 쌍 {len(rows)}개 점수 기록
- 각도 45도·90도·180도 사진 60개를 각각 정면 사진 20개와 비교
- Top-1 검색 정답: {correct}/{len(ranks)} ({correct/len(ranks):.1%})

이 수치는 사진으로 가장 비슷한 물건을 찾는 성능이며, 물품명·장소·날짜·분류·색상·설명 총점의 정확도가 아니다. 사진 점수는 현재 자동매칭 총점에 합산되지 않는다.
흑백 128px 실험실 촬영 자료이므로 교내 촬영 환경과 다르다. 모든 물건이 후보에 존재하는 폐쇄형 검색이며, 물건이 없는 상황이나 실제 주인 확인 성능은 평가하지 않는다.
이 자료로 모델·보정값·임계값을 조정하지 않았다. 별도 보정 없이 cosine 순위로 측정했다. 쌍별 점수와 틀린 물건 번호는 results.json에 기록했다.

출처: https://www.cs.columbia.edu/CAVE/software/softlib/coil-20.php
''';(folder/'report.md').write_text(text,encoding='utf-8');print(f'Top-1: {correct}/{len(ranks)}; report: {folder / "report.md"}')
if __name__=='__main__':main()
