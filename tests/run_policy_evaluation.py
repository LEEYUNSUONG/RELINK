"""Compare old and new policies on fixed scenarios with explicitly unknown inputs."""
import pathlib,json,copy,os,runpy,datetime
ROOT=pathlib.Path(__file__).resolve().parents[1];out=ROOT/'.local/policy-evaluation';out.mkdir(parents=True,exist_ok=True)
original=json.loads((ROOT/'tests/eval_pairs.json').read_text(encoding='utf-8'))['pairs']
pairs=[]
for group,flags in [('known',[]),('unknown-date',['date']),('unknown-location',['location']),('unknown-both',['date','location'])]:
 for source in original:
  p=copy.deepcopy(source);p['id']=group+'/'+p['id'];p['lostUncertain']=flags;pairs.append(p)
dataset=out/'policy_pairs.json';dataset.write_text(json.dumps({'note':'Same 40 synthetic scenarios in four conditions: known inputs, unknown date, unknown place, both unknown. Not 160 independent objects. No parameter fitting on this test.','pairs':pairs},ensure_ascii=False,indent=2),encoding='utf-8')
os.environ['EVAL_PAIRS_FILE']=str(dataset);os.environ['EVAL_OUTPUT']=str(out)
runpy.run_path(str(ROOT/'tests/run_full_evaluation.py'),run_name='__main__')
result=json.loads((out/'results.json').read_text(encoding='utf-8'))
if not result['aiAvailable']:raise RuntimeError('AI unavailable; no AI improvement claim permitted')
def metric(rows,predict):
 tp=fp=fn=tn=0
 for r in rows:
  pred=predict(r)
  if r['same'] and pred:tp+=1
  elif r['same']:fn+=1
  elif pred:fp+=1
  else:tn+=1
 return {'tp':tp,'fp':fp,'fn':fn,'tn':tn,'precision':tp/(tp+fp) if tp+fp else None,'recall':tp/(tp+fn),'accuracy':(tp+tn)/len(rows)}
metrics=[];lines=['# 사진과 불확실 정보 추천 정책 비교','',f'실행일 {datetime.date.today()}. 원본 시나리오 40쌍 × 입력 조건 4개. 실제 교내 정확도 아님.','사진 없는 입력 조건 비교이며 기존 보정값 0.3과 50/70점은 그대로 유지했다.','이전 시스템은 날짜/장소 미입력 등록을 지원하지 않았으므로 해당 조건의 이전 결과는 후보 없음으로 처리했다. 미입력 지원 범위 확대를 측정하는 것이며, 기존에 입력된 실제 게시글의 성능 향상 수치가 아니다.','', '|입력 조건|기능|정책|정확도|정밀도|재현율|TP|FP|FN|TN|','|---|---|---|---|---|---|---|---|---|---|---|']
for group in ['known','unknown-date','unknown-location','unknown-both']:
 rows=[r for r in result['rows'] if r['id'].startswith(group+'/')]
 for task in ['candidate','alert']:
  threshold=result['saveThreshold'] if task=='candidate' else result['notifyThreshold']
  for policy in ['old','new']:
   pred=(lambda r:r['legacyAI']>=threshold) if policy=='old' else ((lambda r:r['aiRank']>=threshold) if task=='candidate' else (lambda r:r['aiAlert']))
   m=metric(rows,pred);metrics.append(dict(group=group,task=task,policy=policy,**m))
   fmt=lambda v:'-' if v is None else f'{v:.1%}'
   lines.append('|'+ '|'.join([group,task,policy,fmt(m['accuracy']),fmt(m['precision']),fmt(m['recall']),*[str(m[k]) for k in ['tp','fp','fn','tn']]])+'|')
(out/'policy-metrics.json').write_text(json.dumps(metrics,indent=2))
lines+=['','후보를 넓히면 오추천이 늘 수 있으므로 후보와 자동 알림은 구분한다. 두 항목 모두 모르면 후보만 표시하고 자동 알림은 보내지 않는다.','공개 COIL-20 사진 평가는 별도로 기록하며 교내 전체 정확도와 합산하지 않는다.']
(out/'policy-report.md').write_text('\n'.join(lines),encoding='utf-8');print('\n'.join(lines))
