"""Run full six-factor evaluation on scenario pairs in a disposable database."""
import tempfile,requests,os,secrets,json,datetime,sys
sys.stdout.reconfigure(encoding='utf-8')
import run_suite as suite
import eval_matching as evaluation

out=__import__('pathlib').Path(os.getenv('EVAL_OUTPUT',str(suite.ROOT/'.local/full-evaluation')));out.mkdir(parents=True,exist_ok=True)
username='evaluationadmin';password='Eval'+secrets.token_hex(4)+'!'
extra=['--app.ai.enabled=true','--app.ai.url=http://127.0.0.1:8002','--app.examples=false','--app.email.require-verification=false']
with tempfile.TemporaryDirectory(prefix='relink-full-evaluation-') as td:
 p,log=suite.start(td,extra)
 try:
  s=requests.Session();c=s.get(suite.BASE+'/api/csrf',timeout=10).json();s.headers[c['headerName']]=c['token']
  r=s.post(suite.BASE+'/api/auth/signup',json=dict(username=username,password=password,passwordConfirm=password,email='evaluation@example.invalid'),timeout=15);r.raise_for_status()
 finally:suite.stop(p,log)
 p,log=suite.start(td,extra+['--app.admin.username='+username])
 try:
  os.environ['ADMIN_USER']=username;os.environ['ADMIN_PASSWORD']=password
  evaluation.BASE=suite.BASE+'/api';evaluation.OUT=out/'report.md'
  result=evaluation.main()
  result['scope']='Randomized-input stress test, NOT real campus accuracy.' if os.getenv('EVAL_PAIRS_FILE') else 'Six-factor scenario evaluation, NOT real campus accuracy; this same dataset was previously used to select calibration floor.'
  result['evaluatedAt']=datetime.datetime.now(datetime.timezone.utc).isoformat()
  (out/'results.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
  with evaluation.OUT.open('a',encoding='utf-8') as f:f.write('\n주의: 무작위 스트레스 테스트는 정답과 입력이 모순될 수 있으므로 실제 정확도로 해석할 수 없습니다.\n' if os.getenv('EVAL_PAIRS_FILE') else '\n주의: 이 자료는 보정 기준 탐색에도 사용된 시나리오입니다. 독립적인 실제 교내 게시글 정확도로 해석할 수 없습니다. 사진 검색 평가 90%와 별도 지표입니다.\n')
  print('RESULT_FILE',evaluation.OUT)
 finally:suite.stop(p,log)
