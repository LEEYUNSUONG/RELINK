"""Reproducible randomized-input stress test. No changes to production data."""
import copy,json,os,pathlib,random,runpy
ROOT=pathlib.Path(__file__).resolve().parents[1]
out=ROOT/'.local/random-evaluation';out.mkdir(parents=True,exist_ok=True)
seed=20261119;rng=random.Random(seed)
original=json.loads((ROOT/'tests/eval_pairs.json').read_text(encoding='utf-8'))['pairs']
places=['산업협력관','공학1관','공학2관','문화1관','문화2관','도의관','식품과학관','운동장','농구장','학생복지센터','창조관','연곡문화센터','대학본관','창의교육센터','학술정보관']
descriptions=['작은 흠집이 있습니다','고양이 스티커가 붙어 있습니다','검정 케이스에 들어 있습니다','눈에 띄는 특징이 없습니다','옆면에 이름이 적혀 있습니다','사용감이 있고 모서리가 닳았습니다','별 모양 장식이 있습니다','작은 파우치에 보관했습니다','새것처럼 깨끗합니다','끈이 달려 있습니다','파란 테이프가 붙어 있습니다','모서리에 금이 가 있습니다']
pairs=[]
for repeat in range(5):
 for source in original:
  p=copy.deepcopy(source);p['id']=f'R{repeat+1}-{source["id"]}';p.pop('lostFrom',None);p.pop('lostAlt',None)
  for side in ['lost','found']:
   building=rng.choice(places);p[side][3]=building;p[side][4]=building+' '+str(rng.randint(1,5))+'층';p[side][6]=rng.randint(0,39);p[side][7]=rng.choice(descriptions)
  pairs.append(p)
data={'seed':seed,'note':'설명·장소·날짜를 양쪽에 독립적으로 무작위 입력한 스트레스 테스트. 물품명·분류·색상 및 원래 시나리오 정답 유지. 40개 원본을 5회 변형한 200쌍이며 독립적인 실제 물건 200개가 아님. 입력과 정답이 모순될 수 있어 실제 정확도로 해석하지 않음.','pairs':pairs}
path=out/'random_pairs.json';path.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8')
os.environ['EVAL_PAIRS_FILE']=str(path);os.environ['EVAL_OUTPUT']=str(out)
runpy.run_path(str(ROOT/'tests/run_full_evaluation.py'),run_name='__main__')
