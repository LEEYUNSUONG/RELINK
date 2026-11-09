import urllib.request,urllib.error,http.cookiejar,json,secrets,base64,time
import argparse
from pathlib import Path
parser=argparse.ArgumentParser(description="로컬 DB에 검증용 계정/게시물을 추가합니다. 실제 AI 및 서버가 필요합니다.")
parser.add_argument("--image",required=True,help="테스트용 PNG/JPEG 경로")
parser.add_argument("--output",default=".local/weekly-evidence.json")
args=parser.parse_args()
class Client:
 def __init__(self):self.jar=http.cookiejar.CookieJar();self.op=urllib.request.build_opener(urllib.request.ProxyHandler({}),urllib.request.HTTPCookieProcessor(self.jar))
 def call(self,path,data=None,method=None,expected=200,csrf=True):
  headers={'Content-Type':'application/json'}
  if (data is not None or method=='POST') and csrf:
   headers['X-CSRF-Token']=self.call('/auth/csrf')['token']
  request=urllib.request.Request('http://127.0.0.1:8080/api'+path,data=json.dumps(data).encode() if data is not None else (b'' if method=='POST' else None),method=method,headers=headers)
  try:r=self.op.open(request,timeout=180)
  except urllib.error.HTTPError as e:r=e
  content=r.read();payload=json.loads(content) if content else None
  assert r.status==expected,(path,r.status,payload)
  return payload
c=Client()
for _ in range(30):
 try:c.call('/codes/categories');break
 except OSError:time.sleep(1)
else:raise RuntimeError('backend unavailable')
password=secrets.token_urlsafe(20);email='week-'+secrets.token_hex(5)+'@example.invalid'
c.call('/auth/signup',dict(email=email,password=password,displayName='주간보고서 검증'),expected=403,csrf=False)
c.call('/items/lost',dict(),expected=401)
u=c.call('/auth/signup',dict(email=email.upper(),password=password,displayName='주간보고서 검증'),expected=201)
assert u['email']==email
c.call('/auth/signup',dict(email=email,password=password,displayName='중복'),expected=409)
c.call('/auth/logout',method='POST',expected=204)
c.call('/auth/me',expected=401)
c.call('/auth/login',dict(email=email,password='wrong'),expected=401)
c.call('/auth/login',dict(email=email,password=password))
print('PASS signup, email normalization, duplicate email, CSRF denial, anonymous denial, logout, bad password, login',flush=True)
image=base64.b64encode(open(args.image,'rb').read()).decode()
review=dict(name='검정 무선 이어폰',description='검정색 이어폰 케이스',categoryCode='ELECTRONICS',imageBase64=image)
r=c.call('/items/lost/review',review)
assert r['advisory_only'] and r['photo_text_similarity'] is not None,r
item=dict(review,placeCode='TEST_1',colorCode='BLACK',occurredOn='2026-11-01')
l=c.call('/items/lost',item,expected=201)
assert l['matching']['status']=='COMPLETE',l
r=c.call('/items/lost/review',review)
assert any(d['id']==l['id'] and d['similarity']>.99 for d in r['duplicates']),r
no_photo=c.call('/items/lost/review',dict(review,imageBase64=None));assert no_photo['status']=='NO_PHOTO'
c.call('/items/lost',dict(item,ownerId=1),expected=403)
other=Client();other_user=other.call('/auth/signup',dict(email='other-'+secrets.token_hex(5)+'@example.invalid',password=password,displayName='권한검증'),expected=201)
other.call(f'/items/lost/{l["id"]}/matches',expected=403)
other.call(f'/items/lost/{l["id"]}/matches',method='POST',expected=403)
assert not other.call('/items/lost/review',review)['duplicates']
f=other.call('/items/found',item,expected=201)
assert f['matching']['status']=='COMPLETE'
assert any(x['lost_id']==l['id'] for x in f['matching']['results'])
print('PASS actual photo/text review, exact duplicate warning, missing photo, forged owner denial, cross-user access denial, candidate isolation, full lost/found model matching',flush=True)
Path(args.output).parent.mkdir(parents=True,exist_ok=True)
json.dump(dict(userId=u['id'],otherId=other_user['id'],lostId=l['id'],foundId=f['id'],review=r,results=f['matching']['results']),open(args.output,'w'),ensure_ascii=False,indent=2)
