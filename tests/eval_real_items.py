"""Evaluate labelled actual post pairs without changing posts or thresholds."""
import argparse,datetime,json,os,pathlib,requests
from eval_matching import metrics

def validate(data):
 pairs=data.get('pairs',[])
 if data.get('source')!='real_physical_items' or not pairs:
  raise ValueError('실제 물건 자료와 정답 쌍이 필요합니다. 빈 양식은 평가할 수 없습니다.')
 seen=set();objects={}
 for p in pairs:
  if not isinstance(p.get('same'),bool):raise ValueError('same은 true/false여야 합니다.')
  for key in ['lostId','foundId']:
   if type(p.get(key))!=int or p[key]<1:raise ValueError('실제 게시글 번호가 필요합니다.')
  key=(p['lostId'],p['foundId'])
  if key in seen:raise ValueError('중복된 평가 쌍입니다.')
  seen.add(key)
  if not p.get('evidence'):raise ValueError('실제 소유 확인 등 정답 근거를 입력해주세요.')
 if not any(p['same'] for p in pairs) or not any(not p['same'] for p in pairs):
  raise ValueError('같은 물건과 다른 물건 사례를 모두 포함해주세요.')
 return pairs

def main():
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('dataset',type=pathlib.Path);parser.add_argument('--base-url',default='http://127.0.0.1:8081')
 parser.add_argument('--output',type=pathlib.Path,default=pathlib.Path('.local/real-evaluation'))
 parser.add_argument('--validate-only',action='store_true');args=parser.parse_args()
 data=json.loads(args.dataset.read_text(encoding='utf-8'));pairs=validate(data)
 if args.validate_only:print('자료 형식 확인 완료. 실제 성능 평가는 실행하지 않았습니다.');return
 s=requests.Session();base=args.base_url.rstrip('/')+'/api'
 def csrf():
  r=s.get(base+'/csrf',timeout=15);r.raise_for_status();c=r.json();s.headers[c['headerName']]=c['token']
 csrf();r=s.post(base+'/auth/login',json={'username':os.environ['ADMIN_USER'],'password':os.environ['ADMIN_PASSWORD']},timeout=15);r.raise_for_status();csrf()
 fields=['title','category','subcategory','building','location','color','itemDate','itemDateFrom','description','altBuildings']
 snapshot=[]
 for n,p in enumerate(pairs):
  record={'id':str(n+1),'same':p['same']}
  for kind,key in [('LOST','lostId'),('FOUND','foundId')]:
   r=s.get(base+'/lost/'+str(p[key]),timeout=15);r.raise_for_status();item=r.json()
   if item.get('type')!=kind or item.get('status')!='ACTIVE':raise ValueError('진행 중인 실제 분실/습득 게시글을 선택해주세요.')
   if any(x in item['title'] for x in ['[예시]','[테스트]']):raise ValueError('테스트 게시글은 실제 평가에 포함할 수 없습니다.')
   record[kind.lower()]={k:item.get(k) for k in fields}
  snapshot.append(record)
 r=s.post(base+'/admin/match-evaluate',json={'pairs':snapshot},timeout=900);r.raise_for_status();result=r.json()
 rows=result['rows']
 if len(rows)!=len(pairs):raise ValueError('평가 응답 개수가 일치하지 않습니다.')
 engines=['rule']+(['ai'] if result['aiAvailable'] else [])
 summary=[]
 for key in engines:
  for threshold in sorted(set([result['saveThreshold'],result['notifyThreshold']])):
   m=metrics(rows,key,threshold);p=m['precision'];rec=m['recall'];m['f1']=2*p*rec/(p+rec) if p is not None and rec is not None and p+rec else 0
   summary.append(dict(engine=key,threshold=threshold,**m))
 errors=[dict(pair=pairs[int(row['id'])-1],scores=row) for row in rows if any((row[k]>=result['notifyThreshold'])!=row['same'] for k in engines)]
 report={'evaluatedAt':datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).isoformat(),'source':data['source'],'pairCount':len(pairs),'aiAvailable':result['aiAvailable'],'settings':{k:v for k,v in result.items() if k!='rows'},'metrics':summary,'errors':errors,'rows':rows}
 args.output.mkdir(parents=True,exist_ok=True)
 (args.output/'results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
 lines=['# 실제 물건 자동매칭 평가','',f'평가 쌍 {len(pairs)}개. AI 사용 가능: {result["aiAvailable"]}.','', '사진 점수는 현행 총점에 포함되지 않으며 이 평가는 6항목 매칭 점수를 평가합니다.','기준값은 이 평가 자료에 맞추어 자동 조정하지 않습니다. 같은 물건이 여러 쌍에 반복 포함되면 결과가 편향될 수 있습니다.','', '|엔진|기준점수|정밀도|재현율|F1|정확도|TP|FP|FN|TN|','|---|---|---|---|---|---|---|---|---|---|']
 def fmt(x):return '-' if x is None else f'{x:.3f}'
 for m in summary:lines.append('|'+ '|'.join(str(m[k]) if k in ['engine','threshold','tp','fp','fn','tn'] else fmt(m[k]) for k in ['engine','threshold','precision','recall','f1','accuracy','tp','fp','fn','tn'])+'|')
 lines+=['',f'잘못 추천하거나 놓친 사례 {len(errors)}개는 results.json에 기록했습니다.']
 if not result['aiAvailable']:lines+=['AI 평가에 실패하여 규칙 엔진 결과만 기록했습니다. AI 정확도 측정 완료로 해석하지 마세요.']
 (args.output/'report.md').write_text('\n'.join(lines),encoding='utf-8');print('\n'.join(lines))

if __name__=='__main__':main()
