"""Real SMTP protocol against local capture server; AI HTTP contract with explicit test doubles.
Does NOT evaluate actual SigLIP2/BGE-M3 weights or recommendation accuracy.
"""
import io,json,os,re,socketserver,tempfile,threading,email,datetime,requests
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from PIL import Image
from run_suite import start,stop,BASE
messages=[];calls=[];checks=[]
def ok(x,label):
 assert x,label
 checks.append(label)
class SMTP(socketserver.StreamRequestHandler):
 def handle(self):
  self.wfile.write(b'220 localhost ESMTP\r\n')
  while line:=self.rfile.readline():
   verb=line.decode(errors='replace').split()[0].upper()
   if verb in ('EHLO','HELO'):self.wfile.write(b'250 localhost\r\n')
   elif verb=='DATA':
    self.wfile.write(b'354 End with dot\r\n');data=b''
    while (line:=self.rfile.readline())!=b'.\r\n':
     if not line:break
     data+=line
    messages.append(email.message_from_bytes(data));self.wfile.write(b'250 accepted\r\n')
   elif verb=='QUIT':self.wfile.write(b'221 bye\r\n');return
   else:self.wfile.write(b'250 OK\r\n')
class FakeAI(BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_POST(self):
  if self.headers.get('Transfer-Encoding','').lower()=='chunked':
   body=b''
   while True:
    size=int(self.rfile.readline().split(b';')[0].strip(),16)
    if size==0:
     self.rfile.readline();break
    body+=self.rfile.read(size);self.rfile.read(2)
  else:body=self.rfile.read(int(self.headers.get('Content-Length',0)))
  calls.append(self.path)
  if self.path=='/rank':
   d=json.loads(body);out={'model':'TEST-DOUBLE-NOT-AI','items':[{'id':x['id'],'score':.75} for x in d['documents']]}
  elif self.path=='/compare':out={'model_version':'TEST-DOUBLE-NOT-AI','score':100.,'image_score':100.,'components':dict(name=1.,place=1.,date=1.,category=1.,color=1.,description=1.)}
  elif self.path=='/embedding':out={'model':'TEST-DOUBLE-NOT-AI','vector':[1.,0.,0.]}
  elif self.path=='/check':out={'model':'TEST-DOUBLE-NOT-AI','compatibility':.6,'calibrated':False}
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type','application/json');self.end_headers();self.wfile.write(json.dumps(out).encode())
smtp=socketserver.ThreadingTCPServer(('127.0.0.1',0),SMTP);smtp.daemon_threads=True
ai=ThreadingHTTPServer(('127.0.0.1',0),FakeAI)
for server in [smtp,ai]:threading.Thread(target=server.serve_forever,daemon=True).start()
def session():
 s=requests.Session();c=s.get(BASE+'/api/csrf').json();s.headers[c['headerName']]=c['token'];return s
def signup(s,name,code=None):return s.post(BASE+'/api/auth/signup',json={'username':name,'email':name+'@example.com','password':'Test123!','passwordConfirm':'Test123!','code':code})
def login(name,password='Test123!'):
 s=session();r=s.post(BASE+'/api/auth/login',json={'username':name,'password':password});assert r.ok,r.text;return s

def code(s,address,purpose):
 r=s.post(BASE+'/api/auth/email-code',json={'email':address,'purpose':purpose});assert r.ok,r.text
 m=next(x for x in reversed(messages) if x['To']==address)
 return re.search(r'\d{6}',m.get_payload(decode=True).decode(m.get_content_charset() or 'utf8')).group()
with tempfile.TemporaryDirectory(prefix='relink-services-') as td:
 p,log=start(td)
 try:
  for name in ['mailadmin','resetuser','changeuser','finduser']:assert signup(session(),name).status_code==201
 finally:stop(p,log)
 p,log=start(td,['--app.admin.username=mailadmin','--app.email.enabled=true','--app.email.require-verification=true',f'--spring.mail.port={smtp.server_address[1]}','--spring.mail.host=127.0.0.1','--app.ai.enabled=true',f'--app.ai.url=http://127.0.0.1:{ai.server_port}'])
 try:
  s=session();ok(signup(s,'verifieduser').status_code==400,'required verification enforced')
  c=code(s,'verifieduser@example.com','VERIFY');wrong='000000' if c!='000000' else '111111'
  ok(signup(s,'verifieduser',wrong).status_code==400,'wrong email code rejected')
  r=signup(s,'verifieduser',c);ok(r.status_code==201 and r.json()['emailVerified'],'SMTP code verifies signup');owner=login('verifieduser')
  s=session();c=code(s,'resetuser@example.com','RESET');b={'email':'resetuser@example.com','code':c,'password':'Changed1!','passwordConfirm':'Changed1!'}
  ok(s.post(BASE+'/api/auth/reset-password',json=b).ok,'SMTP password reset');ok(s.post(BASE+'/api/auth/reset-password',json=b).status_code==400,'email code single use');login('resetuser','Changed1!');ok(True,'reset password usable')
  c=code(s,'finduser@example.com','FIND');ok(s.post(BASE+'/api/auth/find-id',json={'email':'finduser@example.com','code':c}).json()['username']=='finduser','verified ID recovery')
  change=login('changeuser');c=code(change,'newmail@example.com','CHANGE');ok(change.put(BASE+'/api/me/email',json={'email':'newmail@example.com','code':c}).json()['email']=='newmail@example.com','verified email change')
  ok(change.post(BASE+'/api/auth/email-code',json={'email':'newmail@example.com','purpose':'CHANGE'}).status_code==429,'mail resend throttled')
  admin=login('mailadmin');r=admin.post(BASE+'/api/admin/opportunities',json={'title':'공모전 테스트','type':'공모전','field':'IT','summary':'웹 개발','deadline':'2027-12-31'});assert r.ok,r.text
  owner.put(BASE+'/api/me',json={'name':'학생','interests':'웹 개발','department':'컴퓨터'})
  r=owner.get(BASE+'/api/recommendations').json();ok(r['engine']=='AI' and r['model']=='TEST-DOUBLE-NOT-AI' and r['items'][0]['score']==.75,'AI ranking HTTP contract')
  def upload(s):
   b=io.BytesIO();Image.new('RGB',(20,20),'black').save(b,format='PNG');return s.post(BASE+'/api/uploads',files={'file':('image.png',b.getvalue(),'image/png')}).json()['url']
  u1=upload(owner);u2=upload(admin);b={'type':'LOST','title':'검정 지갑','category':'의류·잡화','subcategory':'지갑','location':'학술정보관','building':'학술정보관','color':'검정','itemDate':str(datetime.date.today()),'description':'별 스티커','imageUrl':u1}
  lost=owner.post(BASE+'/api/lost',json=b).json()
  stream=owner.get(BASE+'/api/events',stream=True,timeout=(3,5));lines=stream.iter_lines(chunk_size=1);ok(next(lines)==b'event:ready','SSE stream ready');next(lines);next(lines)
  found=admin.post(BASE+'/api/lost',json={**b,'type':'FOUND','imageUrl':u2}).json()
  ok(next(lines)==b'event:update','SSE delivers matching notification');stream.close()
  r=owner.get(BASE+f"/api/lost/{lost['id']}/ai-matches").json();ok(r['engine']=='AI' and r['items'][0]['item']['id']==found['id'] and r['items'][0]['score']==1.,'AI image similarity HTTP contract')
  owner.get(BASE+f"/api/lost/{lost['id']}/ai-matches");ok(calls.count('/embedding')==2,'image embeddings cached')
  r=owner.post(BASE+'/api/ai/check',json={'imageUrl':u1,'text':'검정 지갑'}).json();ok(r['compatibility']==.6 and r['calibrated']==False,'image/text compatibility HTTP contract')
  ok(admin.get(BASE+f"/api/lost/{lost['id']}/ai-matches").status_code==403,'AI private recommendation protected')
  owner.delete(BASE+f"/api/lost/{lost['id']}");ok(requests.get(BASE+f"/api/lost/{lost['id']}").status_code==404,'deleted lost post hidden')
  ok(owner.put(BASE+'/api/me',json={'name':'학생','profileImage':u1}).json()['profileImage']==u1,'profile photo persisted')
  print(f'PASS: {len(checks)} mail/AI-connector checks (AI test double, not model inference)')
  for x in checks:print('  '+x)
 finally:stop(p,log)
for server in [smtp,ai]:server.shutdown();server.server_close()
