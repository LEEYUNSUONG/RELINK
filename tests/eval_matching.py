"""AI vs rule matching on labelled pairs (tests/eval_pairs.json). Writes EVAL_RESULTS.md.

Run against a server where ADMIN_USER/ADMIN_PASSWORD is an admin account:
  BASE_URL=http://127.0.0.1:8080 ADMIN_USER=... ADMIN_PASSWORD=... python tests/eval_matching.py
Nothing is saved: /api/admin/match-evaluate only scores the pairs.
"""
import datetime
import json
import os
import pathlib
import requests

BASE = os.getenv('BASE_URL', 'http://127.0.0.1:8080') + '/api'
HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent / 'EVAL_RESULTS.md'
base_day = datetime.date.today() - datetime.timedelta(days=40)


def item(row, alt=None, start=None):
    title, cat, sub, building, location, color, offset, desc = row
    d = dict(title=title, category=cat, subcategory=sub, building=building, location=location, color=color,
             itemDate=str(base_day + datetime.timedelta(days=offset)), description=desc)
    if start is not None:
        d['itemDateFrom'] = str(base_day + datetime.timedelta(days=start))
    return d, alt


def metrics(rows, key, threshold):
    tp = sum(1 for r in rows if r['same'] and r[key] >= threshold)
    fp = sum(1 for r in rows if not r['same'] and r[key] >= threshold)
    fn = sum(1 for r in rows if r['same'] and r[key] < threshold)
    tn = sum(1 for r in rows if not r['same'] and r[key] < threshold)
    precision = tp / (tp + fp) if tp + fp else None
    recall = tp / (tp + fn) if tp + fn else None
    return dict(tp=tp, fp=fp, fn=fn, tn=tn, precision=precision, recall=recall, accuracy=(tp + tn) / len(rows))


def pct(v):
    return '-' if v is None else f'{v * 100:.1f}%'


def main():
    dataset_path = pathlib.Path(os.getenv('EVAL_PAIRS_FILE', str(HERE / 'eval_pairs.json')))
    data = json.loads(dataset_path.read_text(encoding='utf-8'))
    pairs = []
    for p in data['pairs']:
        lost, _ = item(p['lost'], start=p.get('lostFrom'))
        found, _ = item(p['found'])
        for flag in p.get('lostUncertain', []):
            if flag == 'date':
                lost['dateUncertain'] = True
                lost['itemDate'] = None
                lost.pop('itemDateFrom', None)
            elif flag == 'location':
                lost['locationUncertain'] = True
                lost['building'] = None
                lost['location'] = None
        pairs.append(dict(id=p['id'], same=p['same'], lost=lost, found=found, alt=p.get('lostAlt')))
    s = requests.Session()
    c = s.get(BASE + '/csrf').json()
    s.headers[c['headerName']] = c['token']
    r = s.post(BASE + '/auth/login', json=dict(username=os.environ['ADMIN_USER'], password=os.environ['ADMIN_PASSWORD']))
    r.raise_for_status()
    c = s.get(BASE + '/csrf').json()
    s.headers[c['headerName']] = c['token']
    for p in pairs:
        if p['alt']:
            p['lost']['altBuildings'] = p['alt']
    body = dict(pairs=[dict(id=p['id'], same=p['same'], lost=p['lost'], found=p['found']) for p in pairs])
    r = s.post(BASE + '/admin/match-evaluate', json=body, timeout=900)
    r.raise_for_status()
    result = r.json()
    rows = result['rows']
    notify, save = result['notifyThreshold'], result['saveThreshold']
    weights = [int(x) for x in result['weights'].split(',')]
    sweep = []
    if result['aiAvailable']:
        # AI text calibration: cosine <= floor counts as 0. Recompute totals for each floor from the raw parts.
        def ai_total(r, floor):
            if r['filtered']:
                return 0.0
            cal = lambda c: max(0.0, min(1.0, (c - floor) / (1 - floor)))
            return r['ruleBase'] + weights[0] * cal(r['aiNameCosine']) + weights[5] * cal(r['aiDescriptionCosine'])
        for floor in [0.0, 0.3, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7]:
            scored = [dict(r, ai=ai_total(r, floor)) for r in rows]
            m = metrics(scored, 'ai', notify)
            f1 = 2 * m['precision'] * m['recall'] / (m['precision'] + m['recall']) if m['precision'] and m['recall'] else 0
            sweep.append(dict(floor=floor, f1=f1, **m))
    engines = [('rule', '규칙 엔진 (보고서 표 5-7)')] + ([('ai', 'AI 엔진 (물건명·설명 의미 비교)')] if result['aiAvailable'] else [])
    lines = ['# 매칭 정확도 평가 (AI vs 규칙)', '',
             f'- 실행일: {datetime.date.today()} · 평가 쌍: {len(rows)}개 (같은 물건 {sum(r["same"] for r in rows)}개 / 다른 물건 {sum(not r["same"] for r in rows)}개)',
             f'- 가중치: {result["weights"]} (물품명·장소·날짜·카테고리·색상·설명) · 알림 기준 {notify}점 · 저장 기준 {save}점',
             f'- AI 서버: {"사용" if result["aiAvailable"] else "연결 안 됨 (규칙 엔진만 평가)"}',
             f'- 데이터: `{dataset_path.name}` (시나리오 자료, 실제 사용자 데이터 아님)',
             '- 자료 설명: ' + data.get('note', ''), '']
    for threshold, label in ((notify, '알림 기준'), (save, '목록 노출 기준')):
        lines += [f'## {label} ({threshold}점 이상을 "같은 물건"으로 판단)', '',
                  '| 엔진 | 정밀도 (알림 중 실제 일치) | 재현율 (실제 일치 중 찾아냄) | 정확도 | TP | FP | FN | TN |', '|---|---|---|---|---|---|---|---|']
        for key, name in engines:
            m = metrics(rows, key, threshold)
            lines.append(f'| {name} | {pct(m["precision"])} | {pct(m["recall"])} | {pct(m["accuracy"])} | {m["tp"]} | {m["fp"]} | {m["fn"]} | {m["tn"]} |')
        lines.append('')
    if sweep:
        rule_m = metrics(rows, 'rule', notify)
        rule_f1 = 2 * rule_m['precision'] * rule_m['recall'] / (rule_m['precision'] + rule_m['recall']) if rule_m['precision'] and rule_m['recall'] else 0
        best = max(sweep, key=lambda x: (round(x['f1'], 4), x['precision'] or 0))
        lines += [f'## AI 보정 기준(aiTextFloor) 탐색 — 알림 기준 {notify}점', '',
                  f'임베딩 코사인은 관련 없는 문장도 0.4~0.6이 나오므로 `(cos - floor) / (1 - floor)`로 보정합니다. 현재 설정값: {result["aiTextFloor"]}', '',
                  '| floor | 정밀도 | 재현율 | F1 | 정확도 |', '|---|---|---|---|---|']
        for x in sweep:
            mark = ' ← 최고 F1' if x is best else ''
            lines.append(f'| {x["floor"]} | {pct(x["precision"])} | {pct(x["recall"])} | {x["f1"]:.3f} | {pct(x["accuracy"])}{mark} |')
        lines += ['', f'비교: 규칙 엔진 F1 {rule_f1:.3f}', '']
    lines += ['## 쌍별 점수', '', '| ID | 정답 | 분실물 | 습득물 | 규칙 | AI |', '|---|---|---|---|---|---|']
    by_id = {p['id']: p for p in pairs}
    for r in rows:
        p = by_id[r['id']]
        ai = f'{r.get("ai", 0):.1f}' if result['aiAvailable'] else '-'
        flag = ' (후보 제외)' if r['filtered'] else ''
        lines.append(f'| {r["id"]} | {"같음" if r["same"] else "다름"} | {p["lost"]["title"]} | {p["found"]["title"]} | {r["rule"]:.1f}{flag} | {ai} |')
    lines += ['', '※ 점수는 같은 물건일 확률이 아니라 항목별 유사도에 가중치를 곱한 값입니다.']
    OUT.write_text('\n'.join(lines) + '\n', encoding='utf-8')
    print('\n'.join(lines[:24]))
    return result


if __name__ == '__main__':
    main()
