"""Community API checks; use a disposable DB and pre-bootstrapped integrationadmin."""
import datetime, os, uuid, requests
BASE=os.getenv('BASE_URL','http://127.0.0.1:8080')+'/api'
checks=[]
def ok(x,label):
 assert x,label
 checks.append(label)
def session():
 s=requests.Session();c=s.get(BASE+'/csrf').json();s.headers[c['headerName']]=c['token'];return s
def account():
 s=session();tag='user'+uuid.uuid4().hex[:8];body=dict(username=tag,email=tag+'@example.com',password='Test123!',passwordConfirm='Test123!');r=s.post(BASE+'/auth/signup',json=body);assert r.status_code==201,r.text;s.post(BASE+'/auth/login',json=body);return s,r.json(),body
def post(s,path,body):
 r=s.post(BASE+path,json=body);assert r.ok,(path,r.status_code,r.text);return r.json() if r.content else None
owner,u,creds=account();buyer,v,_=account();third,w,_=account();admin=session();admin_response=admin.post(BASE+'/auth/login',json={'username':'integrationadmin','password':'Test123!'});assert admin_response.ok,(admin_response.status_code,admin_response.text);ok(admin_response.json()['role']=='ADMIN','admin bootstrap role')
ok(owner.get(BASE+'/admin/inquiries').status_code==403,'ordinary user cannot access admin')
p=post(owner,'/products',dict(title='중고 전공책',category='도서 / 전공책',price=9000,conditionText='깨끗함',description='필기 없는 책',imageUrl=''))
ok(buyer.put(BASE+f"/products/{p['id']}",json={**p,'price':0}).status_code==403,'only seller can edit product')
ok(owner.put(BASE+f"/products/{p['id']}",json={**p,'price':8000}).json()['price']==8000,'product edit persisted')
for kind in ['PRODUCT','CART']:
 b=post(buyer,'/bookmarks',dict(kind=kind,targetId=p['id']));ok(post(buyer,'/bookmarks',dict(kind=kind,targetId=p['id']))['id']==b['id'],kind+' save idempotent');ok(third.delete(BASE+f"/bookmarks/{b['id']}").status_code==403,kind+' saved item private')
ok(len(buyer.get(BASE+'/bookmarks').json())==2,'cart and wishlist separate')
room=post(buyer,'/rooms',dict(kind='PRODUCT',targetId=p['id']));rid=room['id'];ok(post(buyer,'/rooms',dict(kind='PRODUCT',targetId=p['id']))['id']==rid,'room reused')
ok(third.get(BASE+f'/rooms/{rid}/messages').status_code==403,'private room read denied');ok(third.post(BASE+f'/rooms/{rid}/messages',json={'text':'침입'}).status_code==403,'private room write denied')
m=post(buyer,f'/rooms/{rid}/messages',dict(text='구매할게요'))
ok(owner.get(BASE+'/rooms').json()[0]['unread']==1,'unread counter')
ok(owner.get(BASE+f'/rooms/{rid}/messages').json()[0]['readFlag'],'message read persistence')
ok(owner.delete(BASE+f"/messages/{m['id']}").status_code==403,'other sender cannot delete')
ok(buyer.delete(BASE+f"/messages/{m['id']}").ok and not owner.get(BASE+f'/rooms/{rid}/messages').json(),'sender message deletion')
post(owner,f"/blocks/{v['id']}",{})
ok(buyer.post(BASE+f'/rooms/{rid}/messages',json={'text':'차단 확인'}).status_code==403,'bidirectional block prevents messages')
block=owner.get(BASE+'/blocks').json()[0];ok(buyer.delete(BASE+f"/blocks/{block['id']}").status_code==403,'cannot undo other user block');ok(owner.delete(BASE+f"/blocks/{block['id']}").ok,'block list unblock');post(buyer,f'/rooms/{rid}/messages',{'text':'차단 해제'})
ok(owner.post(BASE+f"/products/{p['id']}/complete",json={'buyerId':w['id']}).status_code==400,'transaction buyer must have chatted')
ok(post(owner,f"/products/{p['id']}/complete",{'buyerId':v['id']})['status']=='SOLD','transaction completion persisted')
ok(third.post(BASE+f"/products/{p['id']}/reviews",json={'rating':5,'content':'거짓 후기'}).status_code==403,'only completed buyer reviews')
post(buyer,f"/products/{p['id']}/reviews",{'rating':5,'content':'친절해요'});ok(buyer.post(BASE+f"/products/{p['id']}/reviews",json={'rating':5,'content':'중복'}).status_code==409,'duplicate review rejected')
i=post(owner,'/inquiries',{'title':'문의합니다','content':'도움이 필요해요'});ok(buyer.get(BASE+'/inquiries').json()==[],'inquiries private');ok(admin.put(BASE+f"/admin/inquiries/{i['id']}",json={'answer':'확인했습니다'}).json()['status']=='ANSWERED','admin answers inquiry');ok(owner.get(BASE+'/inquiries').json()[0]['answer']=='확인했습니다','answer visible to author')
r=post(owner,'/reports',{'targetType':'PRODUCT','targetId':p['id'],'reason':'신고 테스트'});ok(admin.put(BASE+f"/admin/reports/{r['id']}",json={'status':'RESOLVED'}).json()['status']=='RESOLVED','admin report resolution')
post(admin,'/admin/support',{'kind':'FAQ','title':'문의 방법','content':'지원 메뉴를 이용하세요.'});ok(any(x['title']=='문의 방법' for x in requests.get(BASE+'/support').json()),'public support article')
a=post(admin,'/admin/opportunities',dict(title='IT 웹 공모전',type='공모전',field='IT·소프트웨어',subfield='웹',summary='IT 서비스 만들기',deadline=str(datetime.date.today()+datetime.timedelta(days=2)),target='대학생',relatedDepartment='컴퓨터',region='전국',skills='IT,프론트엔드',host='테스트 주최',sourceUrl='https://example.com',imageUrl=''))
owner.put(BASE+'/me',json={'name':'테스터','department':'컴퓨터','interests':'IT,프론트엔드','university':''});rec=owner.get(BASE+'/recommendations').json();ok(rec['engine']=='RULES' and rec['items'][0]['activity']['id']==a['id'],'AI unavailable uses explicit keyword fallback')
feed={'items':[dict(sourceId='test:one',country='KR',title='항공서비스 대회',type='공모전',summary='서비스 기획과 발표',field='서비스',deadline='2027-12-31',sourceUrl='https://example.com/event'),dict(sourceId='foreign',country='US')]}
f=post(admin,'/admin/feed/import',feed);ok(f['added']==1 and f['skipped']==1,'feed imports domestic items only');ok(post(admin,'/admin/feed/import',feed)['updated']==1,'feed source ID deduplicates');ok(owner.post(BASE+'/admin/feed/import',json=feed).status_code==403,'feed import requires admin');ok(admin.post(BASE+'/admin/feed/sync').status_code==503,'no invented external feed connection')
post(owner,'/bookmarks',{'kind':'ACTIVITY','targetId':a['id']});ok(any(x['kind']=='ACTIVITY' for x in owner.get(BASE+'/bookmarks').json()),'activity saved')
t=post(owner,'/teams',dict(title='발표팀',content='다양한 분야',roles=['자료 조사','발표'],recruitCount=1,opportunityId=a['id']))
x=post(buyer,f"/teams/{t['id']}/apply",{'role':'발표','introduction':'항공서비스 전공입니다'});y=post(third,f"/teams/{t['id']}/apply",{'role':'자료 조사','introduction':'자료 수집'})
ok(buyer.get(BASE+f"/teams/{t['id']}/applicants").status_code==403,'leader-only applicant list');ok(len(owner.get(BASE+f"/teams/{t['id']}/applicants").json())==2,'leader sees applicants')
ok(owner.put(BASE+f"/team-members/{x['id']}",json={'status':'ACCEPTED'}).json()['status']=='ACCEPTED','application approval persisted');ok(owner.put(BASE+f"/team-members/{y['id']}",json={'status':'ACCEPTED'}).status_code==409,'team capacity enforced');ok(owner.put(BASE+f"/team-members/{y['id']}",json={'status':'REJECTED'}).ok,'application rejection');post(owner,f"/teams/{t['id']}/close",{})
extra,_,_=account();ok(extra.post(BASE+f"/teams/{t['id']}/apply",json={'role':'발표'}).status_code==400,'closed team rejects applications')
for _ in range(2):post(owner,'/search-log',{'keyword':'테스트 검색어'})
ok(any(x['keyword']=='테스트 검색어' and x['count']==2 for x in requests.get(BASE+'/popular-keywords').json()),'actual daily search counts')
ok(owner.put(BASE+'/preferences',json={'notifyChat':False,'notifyMatch':True,'notifyActivity':False}).json()['notifyChat']==False,'notification preferences persist')
count=len(owner.get(BASE+'/notifications').json());post(buyer,f'/rooms/{rid}/messages',{'text':'알림 설정 확인'});ok(len(owner.get(BASE+'/notifications').json())==count,'disabled chat notification honored')
ok(owner.post(BASE+'/auth/email-code',json={'email':creds['email'],'purpose':'RESET'}).status_code==503,'unconfigured mail reports unavailable')
ok(owner.put(BASE+'/me/password',json={'currentPassword':'wrong','password':'Changed1!','passwordConfirm':'Changed1!'}).status_code==400,'password change requires old password');ok(owner.put(BASE+'/me/password',json={'currentPassword':'Test123!','password':'Changed1!','passwordConfirm':'Changed1!'}).ok,'password change saved')
fresh=session();ok(fresh.post(BASE+'/auth/login',json={'username':creds['username'],'password':'Changed1!'}).ok,'new password login')
ok(owner.delete(BASE+f"/products/{p['id']}").ok and requests.get(BASE+f"/products/{p['id']}").status_code==404,'deleted product hidden')
post(owner,'/me/withdraw',{'password':'Changed1!'});ok(owner.get(BASE+'/me').status_code==401,'withdraw invalidates current session');ok(fresh.get(BASE+'/me').status_code==401,'withdraw disables another active session')
print(f'PASS: {len(checks)} community checks')
for x in checks:print('  '+x)
