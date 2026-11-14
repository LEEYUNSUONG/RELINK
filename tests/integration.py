"""Run against a disposable server/database: python tests/integration.py"""
import datetime
import io
import os
import uuid
import requests
from PIL import Image
BASE=os.getenv('BASE_URL','http://127.0.0.1:8080')+'/api'
checks=[]
def ok(condition,label):
    assert condition,label
    checks.append(label)
def session():
    s=requests.Session();c=s.get(BASE+'/csrf').json();s.headers[c['headerName']]=c['token'];return s

def register(s,stem):
    suffix=uuid.uuid4().hex[:9]
    b=dict(username=stem+suffix,password='Test123!',passwordConfirm='Test123!',email=f'{stem}{suffix}@example.com')
    r=s.post(BASE+'/auth/signup',json=b);ok(r.status_code==201,stem+' signup');u=r.json();ok('password' not in u,'password never serialized')
    r=s.post(BASE+'/auth/login',json=b);ok(r.status_code==200,stem+' login');return u,b

a,b=session(),session()
r=a.post(BASE+'/auth/signup',json={'username':'한글','password':'1','passwordConfirm':'2','email':'bad'})
ok(r.status_code==400 and 'username' in r.json()['fields'] and 'password' in r.json()['fields'],'inline validation')
u,credentials=register(a,'owner');v,_=register(b,'finder')
ok(a.get(BASE+'/me').json()['id']==u['id'],'persistent cookie session')
p=dict(name='테스트 이름',university='연성대학교',department='컴퓨터소프트웨어과',interests='IT,백엔드')
ok(a.put(BASE+'/me',json=p).json()['university']=='연성대학교','optional university profile save')
picture=io.BytesIO();Image.new('RGB',(90,90),'black').save(picture,format='PNG')
r=a.post(BASE+'/uploads',files={'file':('test.png',picture.getvalue(),'image/png')});ok(r.status_code==200,'image upload');image=r.json()['url']
ok(requests.get(BASE.removesuffix('/api')+image).headers['Content-Type'].startswith('image/jpeg'),'safe normalized image served')
today=datetime.date.today().isoformat();title='검정 이어폰 '+uuid.uuid4().hex[:8]
x=dict(type='LOST',title=title,category='전자기기',subcategory='이어폰',location='학술정보관 2층',building='학술정보관',color='검정',itemDate=today,description='별 모양 스티커',imageUrl=image)
r=a.post(BASE+'/lost',json=x);ok(r.status_code==201,'lost registration');lost=r.json()
r=b.post(BASE+'/lost',json={**x,'type':'FOUND'});ok(r.status_code==201,'found registration');found=r.json()
ok(found['matchingStatus']=='PENDING','registration returns before background matching finishes')
import time
for _ in range(40):
    if b.get(BASE+f"/lost/{found['id']}").json()['matchingStatus']=='COMPLETE':break
    time.sleep(.25)
detail=b.get(BASE+f"/lost/{found['id']}").json();ok(detail['matchingStatus']=='COMPLETE' and detail['matchingEngine']=='RULE','AI disabled falls back to the rule engine')
r=a.get(BASE+f"/lost/{lost['id']}/matches");rows=r.json()
ok(r.status_code==200 and len(rows)==1 and rows[0]['score']['scoringEngine']=='RULE' and rows[0]['score']['totalScore']==100,'rule engine scores an identical pair 100')
ok('규칙 기반' in rows[0]['explanation']['summary'],'rule-engine results are labelled')
ok(any(n['type']=='LOST_MATCH' for n in a.get(BASE+'/notifications').json()),'rule-engine match notifies')
ok(a.post(BASE+f"/matches/{rows[0]['score']['id']}/feedback",json={'value':'CORRECT'}).json()['feedback']=='CORRECT','lost owner feedback saved')
ok(b.post(BASE+f"/matches/{rows[0]['score']['id']}/feedback",json={'value':'WRONG'}).status_code==403,'only lost owner gives feedback')
ok(a.post(BASE+'/lost',json={**x,'title':'다른 물건','color':'형광'}).status_code==400,'color must come from the code table')
sim=a.post(BASE+'/lost/similar',json=dict(type='LOST',title=title,category='전자기기',building='학술정보관',itemDate=today,description='별 모양 스티커')).json()
ok(any(s['item']['id']==lost['id'] and s['mine'] for s in sim['items']),'duplicate warning finds own similar post')
ok(b.get(BASE+f"/lost/{lost['id']}/matches").status_code==403,'other owner denied match access')
ok(b.post(BASE+f"/lost/{lost['id']}/resolve").status_code==403,'other owner cannot resolve')
ok(a.post(BASE+'/lost',json=x).status_code==409,'duplicate registration blocked')
ok(requests.post(BASE+'/lost',json=x).status_code in (401,403),'anonymous write blocked')
csrf_free=requests.Session();csrf_free.cookies.update(a.cookies)
ok(csrf_free.post(BASE+'/lost',json=x).status_code==403,'CSRF enforced')
r=a.post(BASE+'/ai/check',json={'imageUrl':image,'text':'검정 이어폰'});ok(r.status_code==200 and r.json().get('available') is False,'AI disabled is explicitly reported')
r=a.post(BASE+'/teams',json={'title':'서비스 팀','content':'항공서비스 공모전 준비','roles':['서비스 기획','발표'],'recruitCount':3});ok(r.status_code==200,'free-text team roles saved');team=r.json()
ok(b.post(BASE+f"/teams/{team['id']}/apply",json={'role':'프론트엔드'}).status_code==400,'unlisted role rejected')
ok(b.post(BASE+f"/teams/{team['id']}/apply",json={'role':'발표'}).json()['selectedRole']=='발표','selected role saved')
ok(b.post(BASE+f"/teams/{team['id']}/apply",json={'role':'발표'}).status_code==409,'duplicate application rejected')
ok(a.post(BASE+f"/lost/{lost['id']}/resolve").json()['status']=='RESOLVED','resolve saved')
ok(b.get(BASE+f"/lost/{found['id']}/matches").json()==[],'resolved pairs excluded')
ok(a.post(BASE+'/auth/logout').status_code==204,'logout')
ok(a.get(BASE+'/me').status_code==401,'session invalidated')
a=session();ok(a.post(BASE+'/auth/login',json=credentials).status_code==200,'password remains valid after repeated reads')
print(f'PASS: {len(checks)} checks')
for c in checks:print('  '+c)
