"""Real models, isolated H2 DB: contract/score checks, not accuracy evaluation."""
import os, io, json, tempfile, datetime, uuid
from pathlib import Path
import requests
from PIL import Image
os.environ.setdefault('TEST_PORT','18081')
from run_suite import start, stop, BASE, ROOT
checks=[]
def ok(value,label):
    assert value,label
    checks.append(label)
def session():
    s=requests.Session(); csrf(s); return s
def csrf(s):
    c=s.get(BASE+'/api/csrf',timeout=10).json();s.headers[c['headerName']]=c['token']
def account(name):
    s=session();b=dict(username=name,password='Test123!',passwordConfirm='Test123!',email=name+'@example.invalid')
    r=s.post(BASE+'/api/auth/signup',json=b,timeout=10);ok(r.status_code==201,'signup '+name)
    r=s.post(BASE+'/api/auth/login',json=b,timeout=10);ok(r.ok,'login '+name);csrf(s);return s

with tempfile.TemporaryDirectory(prefix='relink-real-ai-') as td:
    process,log=start(td,['--app.ai.enabled=true','--app.ai.url=http://127.0.0.1:8002'])
    try:
        a=account('lostuser');b=account('founduser')
        ok(a.get(BASE+'/api/ai/status').json()['available'],'backend sees real AI ready')
        photo=io.BytesIO();Image.new('RGB',(160,160),'black').save(photo,format='PNG')
        r=a.post(BASE+'/api/uploads',files={'file':('fixture.png',photo.getvalue(),'image/png')});ok(r.ok,'photo upload');image=r.json()['url']
        r=a.post(BASE+'/api/ai/check',json=dict(imageUrl=image,text='검정색 이어폰 케이스'),timeout=180);ok(r.ok,'real photo/text check')
        review=r.json();ok(review['available'] and isinstance(review['score'],(float,int)) and review['calibrated'] is False,'photo review returns honest numeric reference')
        today=datetime.date.today()
        item=dict(type='LOST',title='검정 무선 이어폰',category='전자기기',subcategory='이어폰',location='학술정보관 2층',building='학술정보관',color='검정',itemDate=today.isoformat(),description='케이스에 별 스티커가 붙어 있습니다.',imageUrl=image)
        r=a.post(BASE+'/api/lost',json=item,timeout=180);ok(r.status_code==201,'lost saved');lost=r.json()
        r=b.post(BASE+'/api/lost',json={**item,'type':'FOUND'},timeout=180);ok(r.status_code==201 and r.json()['matchingStatus']=='COMPLETE','found triggers actual AI matching');found=r.json()
        matches=a.get(BASE+f'/api/lost/{lost["id"]}/matches').json();score=next(m['score'] for m in matches if m['item']['id']==found['id'])
        ok(score['scoringEngine']=='AI' and score['modelVersion'].endswith('six-weights-v1'),'original RELINK engine used')
        for key,expected in dict(itemScore=25,locationScore=20,dateScore=20,categoryScore=15,colorScore=10,descriptionScore=10,totalScore=100).items():
            ok(abs(score[key]-expected)<.01,'original component '+key)
        ok(score['imageScore']>99.9,'photo similarity reported separately')
        ok(len(a.get(BASE+'/api/notifications').json())==1 and len(b.get(BASE+'/api/notifications').json())==1,'70-point notifications reach both accounts')
        r=a.post(BASE+f'/api/lost/{lost["id"]}/matches',timeout=180);ok(r.ok and r.json()['summary']['status']=='COMPLETE','manual AI refresh')
        ok(len(a.get(BASE+'/api/notifications').json())==1,'refresh does not duplicate notifications')
        ok(b.post(BASE+f'/api/lost/{lost["id"]}/matches').status_code==403,'other user cannot recalculate my item')
        r=a.post(BASE+'/api/lost',json={**item,'title':'검정 무선 이어폰 (날짜검증)','itemDate':(today-datetime.timedelta(days=3)).isoformat()},timeout=180);ok(r.status_code==201,'date-boundary fixture saved');dated=r.json()
        s=a.get(BASE+f'/api/lost/{dated["id"]}/matches').json()[0]['score'];ok(abs(s['dateScore']-18)<.001,'linear 30-day date score')
        product=dict(title='AI 연결 후 상품등록 확인',category='도서 / 전공책',price=1000,conditionText='깨끗함',description='기존 ZIP 상품등록 동작 확인',imageUrl='')
        r=a.post(BASE+'/api/products',json=product);ok(r.ok,'ZIP marketplace registration still works')
        ok(requests.get(BASE,timeout=10).status_code==200,'ZIP web page is served')
        evidence=dict(checks=checks,score=score,photoReview=review)
    finally:
        stop(process,log)
    # Offline AI must preserve registration and return PENDING without fabricated scores.
    process,log=start(td,['--app.ai.enabled=true','--app.ai.url=http://127.0.0.1:1'])
    try:
        s=session();r=s.post(BASE+'/api/auth/login',json=dict(username='lostuser',password='Test123!'));ok(r.ok,'login after server restart');csrf(s)
        r=s.post(BASE+'/api/lost',json={**item,'title':'AI 장애 시 보존 확인'},timeout=20);ok(r.status_code==201 and r.json()['matchingStatus']=='PENDING','offline AI preserves item with PENDING')
        r=s.post(BASE+f'/api/lost/{lost["id"]}/matches',timeout=20);ok(r.status_code==503,'offline refresh clearly fails')
        prior=s.get(BASE+f'/api/lost/{lost["id"]}/matches').json();ok(any(abs(m['score']['totalScore']-100)<.01 for m in prior),'offline refresh preserves previous scores')
    finally:stop(process,log)
evidence['checks']=checks
path=ROOT/'.local'/'real-ai-validation.json';path.parent.mkdir(exist_ok=True);path.write_text(json.dumps(evidence,ensure_ascii=False,indent=2),encoding='utf-8')
print('PASS',len(checks),'real-model integration checks')
print(json.dumps(score,ensure_ascii=False,indent=2))
