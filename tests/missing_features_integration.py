"""Checks on a disposable H2 server; never run against a user database."""
import requests,uuid,datetime,io
from PIL import Image
from run_suite import start,stop,BASE
import tempfile
def account():
 s=requests.Session();c=s.get(BASE+'/api/csrf').json();s.headers[c['headerName']]=c['token'];name='check'+uuid.uuid4().hex[:10];b=dict(username=name,password='Test123!',passwordConfirm='Test123!',email=name+'@example.com');r=s.post(BASE+'/api/auth/signup',json=b);assert r.status_code==201,r.text;u=r.json();assert s.post(BASE+'/api/auth/login',json=b).ok;return s,u
def post(s,url,b):
 r=s.post(BASE+'/api'+url,json=b);assert r.ok,r.text;return r.json()
with tempfile.TemporaryDirectory(prefix='relink-new-') as td:
 p,log=start(td,['--app.examples=true','--app.ai.enabled=false'])
 try:
  a,u=account();b,v=account();c,w=account()
  assert len(requests.get(BASE+'/api/products').json())==3
  assert len(requests.get(BASE+'/api/lost').json())==6
  rows=requests.get(BASE+'/api/products').json()+requests.get(BASE+'/api/lost').json()
  assert all('예시' not in x['title'] and '시연' not in x['description'] for x in rows)
  for x in rows:
   if x.get('imageUrl'):
    response=requests.get(BASE+x['imageUrl']);assert response.status_code==200;Image.open(io.BytesIO(response.content)).verify()
  assert len(list(__import__('pathlib').Path(td,'uploads').glob('*.jpg')))==9
  item=dict(type='LOST',title='수정 검사 이어폰',category='전자기기',subcategory='이어폰',location='학술정보관 1층',building='학술정보관',color='흰색',itemDate=datetime.date.today().isoformat(),description='별 스티커')
  old=post(a,'/lost',item);item['title']='수정된 이어폰';url=BASE+'/api/lost/'+str(old['id'])
  assert b.put(url,json=item).status_code==403
  r=a.put(url,json=item);assert r.ok,r.text;assert r.json()['title']==item['title']
  bad={**item,'color':'없는색'};assert a.put(url,json=bad).status_code==400
  uncertain={**item,'title':'날짜 장소 미확인 이어폰','itemDate':None,'building':None,'location':None,'dateUncertain':True,'locationUncertain':True}
  unknown=post(a,'/lost',uncertain)
  found=post(b,'/lost',{**item,'title':uncertain['title'],'type':'FOUND'})
  scored=post(a,'/lost/'+str(unknown['id'])+'/matches',{})['matches']
  pair=next(x['score'] for x in scored if x['item']['id']==found['id'])
  assert pair['rankingScore']==100 and pair['totalScore']==60 and not pair['notificationEligible']
  assert pair['dateScore']==0 and pair['locationScore']==0
  assert b.post(BASE+'/api/lost',json={**uncertain,'type':'FOUND'}).status_code==400
  assert a.post(BASE+'/api/lost',json={**uncertain,'title':'날짜 필수 검사','dateUncertain':False}).status_code==400
  products=[]
  for title in ['첫 상품','둘째 상품']:
   products.append(post(a,'/products',dict(title=title,category='도서·문구 / 전공책',price=1000,description='검사 상품')))
  r1=post(b,'/rooms',dict(kind='PRODUCT',targetId=products[0]['id']));r2=post(b,'/rooms',dict(kind='PRODUCT',targetId=products[1]['id']));assert r1['id']==r2['id']
  room='/rooms/'+str(r1['id']);assert len(b.get(BASE+'/api'+room+'/links').json())==2
  assert c.get(BASE+'/api'+room+'/messages').status_code==403
  m=post(b,room+'/messages',dict(text='안녕하세요 👍'));assert a.get(BASE+'/api'+room+'/messages').json()[-1]['message']==m['message']
  assert b.delete(BASE+'/api'+room).ok;assert b.get(BASE+'/api/rooms').json()==[]
  post(a,room+'/messages',dict(text='다시 대화해요'));assert len(b.get(BASE+'/api/rooms').json())==1
  m=post(a,room+'/messages',dict(proposedAt=(datetime.datetime.now()+datetime.timedelta(days=1)).isoformat(),place='정문'))
  endpoint=BASE+'/api/messages/'+str(m['id'])+'/appointment'
  assert a.put(endpoint,json=dict(status='ACCEPTED')).status_code==403
  assert b.put(endpoint,json=dict(status='ACCEPTED')).json()['appointmentStatus']=='ACCEPTED'
  assert b.put(endpoint,json=dict(status='REJECTED')).status_code==409
  photo=io.BytesIO();Image.new('RGB',(30,30),'blue').save(photo,format='PNG');photo.seek(0)
  image=a.post(BASE+'/api/uploads',files={'file':('photo.png',photo,'image/png')}).json()['url'];post(a,room+'/messages',dict(imageUrl=image))
  assert b.get(BASE+image).status_code==200;assert c.get(BASE+image).status_code==404
  assert b.get(BASE+'/api'+room+'/suggestions').json()['engine']=='QUICK_REPLY'
  print('New feature integration: edit permissions, validation, examples, room unification, linked posts, hide/reappear, appointments, private photos, fallback PASSED')
 finally:stop(p,log)
