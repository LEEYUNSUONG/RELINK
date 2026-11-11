"""Runs API checks against a temporary H2 database. Needs Java 21, requests, Pillow."""
import subprocess,tempfile,os,time,requests,pathlib,sys
ROOT=pathlib.Path(__file__).resolve().parents[1]
JAR=pathlib.Path(sys.argv[1]).resolve() if len(sys.argv)>1 else ROOT/'release/relink.jar'
JAVA=os.getenv('JAVA_TEST','java');PORT=os.getenv('TEST_PORT','18080');BASE='http://127.0.0.1:'+PORT

def start(td,extra=()):
 log=open(pathlib.Path(td)/'server.log','a')
 p=subprocess.Popen([JAVA,'-jar',str(JAR),'--server.port='+PORT,'--spring.datasource.url=jdbc:h2:file:'+td+'/db;MODE=MySQL;WRITE_DELAY=0','--spring.datasource.driver-class-name=org.h2.Driver','--spring.datasource.username=sa','--spring.datasource.password=','--app.upload-dir='+td+'/uploads',*extra],stdout=log,stderr=log,cwd=td)
 for _ in range(120):
  try:
   if requests.get(BASE+'/api/health',timeout=1).status_code==200:return p,log
  except requests.RequestException:pass
  if p.poll()!=None:break
  time.sleep(.5)
 log.close();print((pathlib.Path(td)/'server.log').read_text()[-6000:]);raise RuntimeError('server failed')
def stop(p,log):
 p.terminate();p.wait(timeout=25);log.close()
if __name__=="__main__":
 with tempfile.TemporaryDirectory(prefix='relink-suite-') as td:
  p,log=start(td)
  try:
   s=requests.Session();c=s.get(BASE+'/api/csrf').json();s.headers[c['headerName']]=c['token']
   r=s.post(BASE+'/api/auth/signup',json=dict(username='integrationadmin',password='Test123!',passwordConfirm='Test123!',email='admin@example.com'));assert r.status_code==201,r.text
  finally:stop(p,log)
  p,log=start(td,['--app.admin.username=integrationadmin'])
  try:
   for test in ['integration.py','community_integration.py','claim_integration.py','upload_integration.py','market_integration.py']:
    subprocess.run([sys.executable,str(ROOT/'tests'/test)],env={**os.environ,'BASE_URL':BASE},check=True)
  finally:stop(p,log)
