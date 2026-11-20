"""Fetch the official COIL-20 physical object photographs, without adding fake campus posts."""
import hashlib,json,pathlib,urllib.request,zipfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/'.local/real-benchmark/coil20';OUT.mkdir(parents=True,exist_ok=True)
URL='https://www.cs.columbia.edu/CAVE/databases/SLAM_coil-20_coil-100/coil-20/coil-20-proc.zip'
archive=OUT/'coil-20-proc.zip'
if not archive.exists():
 with urllib.request.urlopen(URL,timeout=90) as response:archive.write_bytes(response.read())
images=[]
with zipfile.ZipFile(archive) as z:
 for info in z.infolist():
  name=pathlib.PurePosixPath(info.filename).name
  if name.startswith('obj') and name.endswith('.png'):
   target=OUT/'images'/name;target.parent.mkdir(exist_ok=True)
   if not target.exists():target.write_bytes(z.read(info))
   images.append(name)
assert len(images)==1440,f'Unexpected image count {len(images)}'
pairs=[]
for obj in range(1,21):
 for view in [9,18,36]:
  pairs.append(dict(left=f'images/obj{obj}__0.png',right=f'images/obj{obj}__{view}.png',same=True,leftObjectId=obj,rightObjectId=obj))
  other=obj%20+1
  pairs.append(dict(left=f'images/obj{obj}__0.png',right=f'images/obj{other}__{view}.png',same=False,leftObjectId=obj,rightObjectId=other))
manifest=dict(dataset='COIL-20',source=URL,sourcePage='https://www.cs.columbia.edu/CAVE/software/softlib/coil-20.php',archiveSHA256=hashlib.sha256(archive.read_bytes()).hexdigest(),physicalObjects=20,imageCount=len(images),pairs=pairs,scope='Real physical object photographs. Not actual campus lost-and-found reports. Dates, locations, colors and descriptions are not fabricated.',citation='S. A. Nene, S. K. Nayar and H. Murase, Columbia Object Image Library (COIL-20), CUCS-005-96, February 1996.')
(OUT/'pairs.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
print(f'Imported {len(images)} photos and {len(pairs)} labelled pairs into {OUT}')
