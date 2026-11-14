"""Ownership check for found items. Run against a disposable server/database:
BASE_URL=http://127.0.0.1:8090 python tests/claim_integration.py"""
import datetime
import io
import os
import uuid
import requests
from PIL import Image

BASE = os.getenv('BASE_URL', 'http://127.0.0.1:8080') + '/api'
checks = []


def ok(condition, label):
    assert condition, label
    checks.append(label)


def session():
    s = requests.Session()
    c = s.get(BASE + '/csrf').json()
    s.headers[c['headerName']] = c['token']
    return s


def user(stem):
    s = session()
    suffix = uuid.uuid4().hex[:9]
    b = dict(username=stem + suffix, password='Test123!', passwordConfirm='Test123!', email=f'{stem}{suffix}@example.com')
    assert s.post(BASE + '/auth/signup', json=b).status_code == 201
    r = s.post(BASE + '/auth/login', json=b)
    assert r.status_code == 200
    c = s.get(BASE + '/csrf').json()
    s.headers[c['headerName']] = c['token']
    return s, s.get(BASE + '/me').json()


def upload(s):
    buf = io.BytesIO()
    Image.new('RGB', (40, 40), (20, 20, 20)).save(buf, 'JPEG')
    return s.post(BASE + '/uploads', files={'file': ('a.jpg', buf.getvalue(), 'image/jpeg')}).json()['url']


today = str(datetime.date.today())
finder, finder_me = user('finder')
owner, owner_me = user('owner')
thief, _ = user('thief')
anon = session()

base = dict(category='전자기기', subcategory='이어폰', location='학술정보관 2층', building='학술정보관', color='흰색', itemDate=today)
lost = owner.post(BASE + '/lost', json={**base, 'type': 'LOST', 'title': '에어팟 프로', 'description': '케이스에 고양이 스티커', 'imageUrl': ''}).json()
photo = upload(finder)
found = finder.post(BASE + '/lost', json={**base, 'type': 'FOUND', 'title': '흰색 무선 이어폰', 'description': '흰색 이어폰 케이스',
                                         'imageUrl': photo, 'hiddenFeatures': '뒷면 고양이 스티커, 모서리 흠집',
                                         'verificationQuestion': '케이스 뒷면에 무엇이 있나요?'}).json()
fid = found['id']
ok(found['hiddenFeatures'] == '뒷면 고양이 스티커, 모서리 흠집' and found['imageUrl'] == photo, 'finder sees own private fields on create')

for who, s in (('anonymous', anon), ('other user', thief)):
    d = s.get(BASE + f'/lost/{fid}').json()
    ok(d['imageUrl'] is None and d['photoHidden'] and d['hiddenFeatures'] is None, who + ': photo and hidden features hidden in detail')
    row = next(x for x in s.get(BASE + '/lost').json() if x['id'] == fid)
    ok(row['imageUrl'] is None and '고양이' not in str(row), who + ': hidden in list')
ok(finder.get(BASE + f'/lost/{fid}').json()['hiddenFeatures'], 'finder sees hidden features in detail')
ok(anon.get(BASE + f'/lost/{fid}/claims').status_code == 401, 'claims require login')

ok(thief.post(BASE + '/rooms', json=dict(kind='LOST', targetId=fid)).status_code == 403, 'chat with finder blocked before approval')
ok(finder.post(BASE + f'/lost/{fid}/claims', json=dict(answer='내 거')).status_code == 403, 'finder cannot claim own item')
ok(thief.post(BASE + f'/lost/{lost["id"]}/claims', json=dict(answer='x')).status_code == 404, 'only found items are claimable')

q = thief.get(BASE + f'/lost/{fid}/claims').json()
ok(q['question'] == '케이스 뒷면에 무엇이 있나요?' and q['remainingAttempts'] == 3 and not q['owner'], 'claimant sees question and attempts')

# Thief guesses three times and is rejected each time, then is locked out.
for n in range(3):
    r = thief.post(BASE + f'/lost/{fid}/claims', json=dict(answer=f'잘 모르겠어요 {n}'))
    ok(r.status_code == 200, f'thief claim {n + 1} accepted')
    ok(thief.post(BASE + f'/lost/{fid}/claims', json=dict(answer='again')).status_code == 409, f'one pending claim at a time {n + 1}')
    ok(thief.post(BASE + f'/claims/{r.json()["id"]}/approve').status_code == 403, f'claimant cannot approve own claim {n + 1}')
    ok(finder.post(BASE + f'/claims/{r.json()["id"]}/reject').ok, f'finder rejects {n + 1}')
ok(thief.post(BASE + f'/lost/{fid}/claims', json=dict(answer='마지막')).status_code == 429, 'attempt limit enforced')
ok(thief.get(BASE + f'/lost/{fid}/claims').json()['remainingAttempts'] == 0, 'remaining attempts reaches zero')

r = owner.post(BASE + f'/lost/{fid}/claims', json=dict(answer='케이스 뒷면에 고양이 스티커가 있어요'))
cid = r.json()['id']
review = finder.get(BASE + f'/lost/{fid}/claims').json()
mine = next(c for c in review['claims'] if c['id'] == cid)
ok(review['owner'] and mine['claimantPost']['id'] == lost['id'] and mine['claimantPost']['postedBeforeFound'], 'finder sees claimant lost post written before found item')
ok(any(n['type'] == 'CLAIM' for n in finder.get(BASE + '/notifications').json()), 'finder notified of claim')
ok(finder.post(BASE + f'/claims/{cid}/approve').ok, 'finder approves owner')
ok(finder.post(BASE + f'/claims/{cid}/approve').status_code == 409, 'decision is final')
ok(any('승인' in n['title'] for n in owner.get(BASE + '/notifications').json()), 'owner notified of approval')

d = owner.get(BASE + f'/lost/{fid}').json()
ok(d['imageUrl'] == photo and d['hiddenFeatures'] is None, 'approved owner sees photo but not hidden features')
ok(thief.get(BASE + f'/lost/{fid}').json()['imageUrl'] is None, 'others still cannot see photo')
ok(owner.post(BASE + '/rooms', json=dict(kind='LOST', targetId=fid)).ok, 'approved owner can open chat')
ok(thief.post(BASE + '/rooms', json=dict(kind='LOST', targetId=fid)).status_code == 403, 'rejected claimant still cannot chat')
ok(thief.post(BASE + '/rooms', json=dict(kind='LOST', targetId=lost['id'])).ok, 'chat on LOST posts unchanged')
root = BASE.removesuffix('/api')
ok(anon.get(root + photo).status_code == 404 and thief.get(root + photo).status_code == 404, 'photo file hidden from others even with the URL')
ok(owner.get(root + photo).status_code == 200 and finder.get(root + photo).status_code == 200, 'photo file served to finder and approved owner')
ok(finder.get(BASE + f'/lost/{fid}').json()['status'] == 'MATCHED', 'approval marks found item MATCHED')
ok(owner.get(BASE + f'/lost/{lost["id"]}').json()['status'] == 'MATCHED', 'approval marks claimant lost post MATCHED')
third, _ = user('late')
ok(third.post(BASE + f'/lost/{fid}/claims', json=dict(answer='저요')).status_code == 409, 'no new claims after owner confirmed')
ok(thief.post(BASE + f'/claims/{cid}/handover').status_code == 403, 'outsider cannot confirm hand-over')
r = finder.post(BASE + f'/claims/{cid}/handover').json()
ok(r['done'] is False and finder.get(BASE + f'/lost/{fid}').json()['status'] == 'MATCHED', 'one-sided hand-over keeps MATCHED')
ok(owner.post(BASE + f'/claims/{cid}/handover').json()['done'] is True, 'both sides confirm hand-over')
ok(finder.get(BASE + f'/lost/{fid}').json()['status'] == 'RETURNED' and owner.get(BASE + f'/lost/{lost["id"]}').json()['status'] == 'RETURNED', 'both posts RETURNED')
print(f'{len(checks)} checks passed')
