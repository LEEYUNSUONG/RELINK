"""Product shipping, images, editing and permissions on a disposable DB."""
import io
import os
import uuid
import requests
from PIL import Image

base = os.environ['BASE_URL'] + '/api'
checks = 0
def ok(value, name):
    global checks
    assert value, name
    checks += 1
def user():
    s = requests.Session()
    def csrf():
        c=s.get(base+'/csrf').json();s.headers[c['headerName']]=c['token']
    csrf();name='market'+uuid.uuid4().hex[:10]
    body=dict(username=name,password='Test123!',passwordConfirm='Test123!',email=name+'@example.com')
    ok(s.post(base+'/auth/signup',json=body).status_code==201,'signup')
    ok(s.post(base+'/auth/login',json=body).status_code==200,'login');csrf()
    return s
s=user();other=user()
photos=[]
for color in ['red','blue']:
    data=io.BytesIO();Image.new('RGB',(80,80),color).save(data,'PNG')
    r=s.post(base+'/uploads',files={'file':('image.png',data.getvalue(),'image/png')})
    ok(r.status_code==200,'upload');photos.append(r.json()['url'])
catalog=requests.get(base+'/market-codes').json()
ok('이어폰' in catalog['디지털·가전'],'public market catalog')
b=dict(title='거래 방법 테스트',category='디지털·가전 / 이어폰',price=65000,conditionText='사용감 적음',description='검사 상품',imageUrls=photos,sizeText='250mm',shipping=True,directTrade=False,shippingIncluded=False,shippingFee=3500,cuShippingFee=1800,gsShippingFee=0)
r=s.post(base+'/products',json=b);ok(r.status_code==200,r.text);p=r.json();pid=p['id']
detail=requests.get(base+f'/products/{pid}').json()
loaded=detail['product']
ok('sellerName' in detail and 'sellerImage' in detail and detail['sellerImage']=='' and 'email' not in detail,'seller profile payload omits private email')
ok(loaded['imageUrls']==photos and loaded['imageUrl']==photos[0],'photos persisted in order')
ok(loaded['shippingFee']==3500 and loaded['cuShippingFee']==1800 and loaded['gsShippingFee']==0,'fees persisted including zero')
ok(loaded['shipping'] and not loaded['directTrade'] and loaded['sizeText']=='250mm','shipping-only and size persisted')
ok(other.put(base+f'/products/{pid}',json=b).status_code==403,'owner-only edit')
for patch in [dict(shipping=False,directTrade=False),dict(shippingFee=None,cuShippingFee=None,gsShippingFee=None),dict(shippingFee=-1),dict(shippingFee=1.5),dict(directTrade=True,meetingPlace=''),dict(imageUrls=photos*3),dict(imageUrls=['/bad.jpg'])]:
    ok(s.post(base+'/products',json={**b,**patch}).status_code==400,'invalid shipping/image input rejected')
edited={**b,'shipping':False,'directTrade':True,'meetingPlace':'연성대학교 정문','imageUrls':photos[::-1]}
r=s.put(base+f'/products/{pid}',json=edited);ok(r.status_code==200,r.text)
p=requests.get(base+f'/products/{pid}').json()['product']
ok(not p['shipping'] and p['directTrade'] and p['meetingPlace']=='연성대학교 정문','direct-only edit persisted')
ok(p['shippingFee'] is None and p['cuShippingFee'] is None and p['gsShippingFee'] is None,'irrelevant shipping fees cleared')
ok(p['imageUrls']==photos[::-1] and p['imageUrl']==photos[1],'photo reorder persisted')
r=s.put(base+f'/products/{pid}',json={**b,'shippingIncluded':True,'directTrade':True,'meetingPlace':'정문'})
ok(r.status_code==200,r.text);p=r.json()
ok(p['shippingIncluded'] and p['shippingFee'] is None and p['directTrade'],'both methods and free shipping')
legacy={k:v for k,v in b.items() if k in ['title','category','price','conditionText','description']}
legacy['imageUrl']=photos[0]
r=s.post(base+'/products',json=legacy);ok(r.status_code==200,'legacy product payload supported')
ok(r.json()['imageUrls']==[photos[0]],'legacy image retained')
completed=s.post(base+f'/products/{pid}/complete',json={})
ok(completed.status_code==200 and completed.json()['status']=='SOLD' and completed.json().get('buyerId') is None,
   'seller can mark sold without assigning a buyer')
ok(other.post(base+f'/products/{pid}/reviews',json={'rating':5,'content':'test'}).status_code==403,
   'unspecified buyer cannot submit a verified transaction review')
print(f'PASS: {checks} market shipping/image/permission checks')
