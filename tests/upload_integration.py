"""Image boundary regressions against a disposable test server."""
import io
import os
import uuid
import requests
from PIL import Image

base = os.environ['BASE_URL'] + '/api'
s = requests.Session()
def csrf():
    c = s.get(base + '/csrf').json()
    s.headers[c['headerName']] = c['token']
csrf()
name = 'img' + uuid.uuid4().hex[:12]
user = dict(username=name, password='Test123!', passwordConfirm='Test123!', email=name+'@example.com')
assert s.post(base+'/auth/signup', json=user).status_code == 201
assert s.post(base+'/auth/login', json=user).status_code == 200
csrf()
for size in [(1, 2000), (2000, 1), (100, 100)]:
    data = io.BytesIO()
    Image.new('RGB', size, 'red').save(data, format='PNG')
    r = s.post(base+'/uploads', files={'file': ('image.png', data.getvalue(), 'image/png')})
    assert r.status_code == 200, (size, r.status_code, r.text)
    loaded = Image.open(io.BytesIO(s.get(os.environ['BASE_URL']+r.json()['url']).content))
    assert min(loaded.size) >= 1 and max(loaded.size) <= 1600
data = io.BytesIO()
Image.new('RGB', (100, 100)).save(data, format='PNG')
for content in [b'not an image', data.getvalue()[:45]]:
    r = s.post(base+'/uploads', files={'file': ('broken.png', content, 'image/png')})
    assert r.status_code == 400, (r.status_code, r.text)
print('PASS: 5 upload boundary and corruption checks')
