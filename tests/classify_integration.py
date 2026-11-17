"""Real classifier HTTP contract with isolated H2 users and uploads, not an accuracy benchmark."""
import io
import tempfile
import requests
import time
from PIL import Image, ImageDraw
from run_suite import start, stop, BASE

for attempt in range(120):
    try:
        if requests.get('http://127.0.0.1:8002/health', timeout=2).status_code == 200:
            break
    except requests.RequestException:
        pass
    time.sleep(1)
else:
    raise RuntimeError('AI model did not become ready')

with tempfile.TemporaryDirectory(prefix='relink-classify-') as td:
    p, log = start(td, ['--app.ai.enabled=true', '--app.ai.url=http://127.0.0.1:8002'])
    try:
        s = requests.Session()
        def csrf():
            c = s.get(BASE+'/api/csrf').json()
            s.headers[c['headerName']] = c['token']
        csrf()
        user = dict(username='classifytest', password='Test123!', passwordConfirm='Test123!', email='classify@example.com')
        assert s.post(BASE+'/api/auth/signup', json=user).status_code == 201
        assert s.post(BASE+'/api/auth/login', json=user).status_code == 200
        csrf()
        image = Image.new('RGB', (400, 400), 'white')
        draw = ImageDraw.Draw(image)
        draw.rounded_rectangle((65, 100, 335, 300), radius=20, fill='black', outline='gray', width=4)
        data = io.BytesIO()
        image.save(data, 'PNG')
        r = s.post(BASE+'/api/uploads', files={'file': ('wallet.png', data.getvalue(), 'image/png')})
        assert r.status_code == 200, r.text
        url = r.json()['url']
        codes = s.get(BASE+'/api/codes').json()
        for _ in range(2):
            r = s.post(BASE+'/api/ai/classify', json={'imageUrl': url}, timeout=120)
            assert r.status_code == 200, r.text
            d = r.json()
            assert d['available'] and not d['calibrated']
            assert any(x['name'] == d['category'] and d['subcategory'] in x['subs'] for x in codes['categories'])
            assert any(x['name'] == d['color'] for x in codes['colors'])
            assert len(d['categoryAlternatives']) == 2
        assert s.post(BASE+'/api/ai/classify', json={'imageUrl':'../../secret'}).status_code == 400
        assert s.post(BASE+'/api/ai/classify', json={'imageUrl':'/api/uploads/00000000-0000-0000-0000-000000000000.jpg'}).status_code == 400
        market = s.get(BASE+'/api/market-codes').json()
        # Detailed clothing options are the same in API and editor; old broad labels remain valid for edits.
        assert {'후드티', '청바지', '티셔츠', '맨투맨', '슬랙스'}.issubset(set(market['의류·잡화']))
        assert {'상의', '하의', '아우터'}.issubset(set(market['의류·잡화']))
        r = s.post(BASE+'/api/ai/classify-product', json={'imageUrl':url}, timeout=120)
        assert r.status_code == 200, r.text
        product = r.json()
        assert product['available'] and product['subcategory'] in market[product['category']]
        assert product['category'] != '의류·잡화' or product['subcategory'] not in ('상의', '하의', '아우터')
        assert all(x['subcategory'] in market[x['category']] for x in product['categoryAlternatives'])
        print('PASS: real model classification, repeated cached labels, valid category/color codes, malformed/missing image rejected')
        print('PASS: real product classification and alternative categories match product catalog')
        print('Synthetic illustration result (not accuracy evaluation):', d['category'], d['subcategory'], d['color'])
    finally:
        stop(p, log)
