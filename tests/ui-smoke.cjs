// npm install --prefix /tmp/relink-ui-test jsdom@26.1.0
// JSDOM_PATH=/tmp/relink-ui-test/node_modules/jsdom node tests/ui-smoke.cjs
const {JSDOM,VirtualConsole}=require(process.env.JSDOM_PATH||'jsdom');
const path=require('path'),fs=require('fs');
const root=path.resolve(__dirname,'..');const bundle=path.join(require('os').tmpdir(),'relink-ui-bundle.js');
require(path.join(root,'frontend/node_modules/esbuild')).buildSync({entryPoints:[root+'/frontend/src/main.jsx'],bundle:true,write:true,outfile:bundle,format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
const errors=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));
const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost:8080',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc});
const w=dom.window;w.scrollTo=()=>{};w.confirm=()=>false;w.prompt=()=>null;w.EventSource=class{addEventListener(){}close(){}};
let logged=true;
const user={id:1,name:'테스트 학생',username:'testuser',email:'test@example.com',role:'ADMIN',department:'컴퓨터소프트웨어과',university:'연성대학교',interests:'IT',notifyChat:true,notifyMatch:true,notifyActivity:true};
const product={id:1,sellerId:2,title:'중고 노트북',category:'디지털·가전 / 노트북',price:120000,description:'테스트 상품',status:'SELLING',shipping:true,directTrade:false,shippingIncluded:false,shippingFee:3500,sizeText:'250mm',imageUrls:['/api/uploads/photo-a.jpg','/api/uploads/photo-b.jpg']};
const activity={id:1,title:'웹 공모전',type:'공모전',field:'IT·개발',summary:'테스트 설명',deadline:'2027-12-31',sourceUrl:'https://example.com'};
const item={id:1,userId:1,title:'검정 지갑',type:'LOST',category:'패션·잡화',subcategory:'지갑',color:'검정',description:'특징',location:'도서관',itemDate:'2026-11-08',status:'ACTIVE'};
const team={id:1,leaderId:1,title:'공모전 발표팀',content:'모집',roles:'기획|발표',recruitCount:3,status:'RECRUITING'};
const fixtures={'/api/codes':{categories:[{name:'의류·잡화',subs:['지갑']}],colors:[{name:'검정'}],places:['학술정보관']},'/api/market-codes':{'디지털·가전':['노트북','이어폰']},'/api/me':user,'/api/products':[product],'/api/products/1':{product,sellerName:'판매자',sellerImage:'/api/uploads/avatar.jpg',reviews:[]},'/api/lost':[item],'/api/lost/1/matches':[], '/api/opportunities':[activity],'/api/teams':[team],'/api/notifications':[], '/api/bookmarks':[],'/api/rooms':[], '/api/support':[{id:1,kind:'NOTICE',title:'이용 안내',content:'내용',createdAt:'2026-11-09T00:00:00'}],'/api/inquiries':[], '/api/blocks':[], '/api/applications':[], '/api/teams/1/applicants':[], '/api/admin/inquiries':[], '/api/admin/reports':[], '/api/popular-keywords':[{keyword:'노트북',count:5}], '/api/recommendations':{engine:'RULES',items:[{activity,score:.5}]},'/api/public-config':{emailVerificationRequired:false},'/api/csrf':{headerName:'X-CSRF-TOKEN',token:'test'}};
w.fetch=async(url,opts={})=>{if(url==='/api/auth/logout'){logged=false;return {ok:true,status:204}}return {ok:!(url==='/api/me'&&!logged),status:url==='/api/me'&&!logged?401:200,json:async()=>fixtures[url]??[]}};
w.eval(fs.readFileSync(bundle,'utf8'));
const delay=()=>new Promise(r=>setTimeout(r,70));let count=0;
function ok(x,msg){if(!x)throw Error(msg);count++;}
async function click(label){const b=[...w.document.querySelectorAll('button')].find(b=>b.textContent.trim()===label||b.getAttribute('aria-label')===label);ok(b,'button '+label);b.click();await delay();ok(!errors.length,errors.join('\n'));}
function has(text){ok(w.document.body.textContent.includes(text),'render '+text)}
(async()=>{
 for(let n=0;n<30&&!w.document.body.textContent.includes('연성대학교');n++)await delay();has('연성대학교');
 await click('중고거래');has('중고 노트북');
 w.document.querySelector('.product-click').click();await delay();has('배송비 3,500원');has('250mm');has('판매자 프로필');ok(w.document.querySelector('.market-seller-avatar img')?.getAttribute('src')==='/api/uploads/avatar.jpg','seller profile image rendered');ok(w.document.querySelectorAll('.market-seller-card').length===1 && !!w.document.querySelector('.detail-image > .market-seller-card'),'seller profile appears exactly once under left product image');
 ok(w.document.querySelectorAll('.market-thumbnails button').length===2,'product photo thumbnails');await click('상품 사진 2');
 ok(w.document.querySelector('.detail-image > img').src.endsWith('photo-b.jpg'),'photo carousel selection');
 await click('중고거래 목록');product.shipping=false;product.directTrade=true;product.meetingPlace='연성대학교 정문';
 w.document.querySelector('.product-click').click();await delay();has('직거래 장소 · 연성대학교 정문');ok(!w.document.querySelector('.product-trade-info').textContent.includes('일반택배'),'direct-only hides shipping');
 await click('중고거래 목록');product.shipping=true;product.shippingIncluded=true;
 w.document.querySelector('.product-click').click();await delay();has('배송비 포함 · 무료배송');has('직거래 장소 · 연성대학교 정문');
 await click('중고거래 목록');await click('상품 등록');has('가격 (원)');
 await click('홈');await click('분실물');has('검정 지갑');
 w.document.querySelector('.item-row').click();await delay();await click('게시글 수정');
 ok(w.document.querySelector('[name=title]').value==='검정 지갑','edit prefilled title');
 ok(w.document.querySelector('[name=description]').value==='특징','edit prefilled description');
 const unknownDate=[...w.document.querySelectorAll('label')].find(x=>x.textContent.includes('분실 날짜를 모르겠어요')).querySelector('input');
 unknownDate.click();await delay();ok(w.document.querySelector('[name=itemDate]').disabled,'unknown date disables date input');
 const unknownPlace=[...w.document.querySelectorAll('label')].find(x=>x.textContent.includes('분실 장소를 모르겠어요')).querySelector('input');
 unknownPlace.click();await delay();ok([...w.document.querySelectorAll('select')].some(x=>x.disabled),'unknown place disables place selector');
 await click('홈');await click('공모전 · 이벤트');has('웹 공모전');
 await click('팀 모집');has('공모전 발표팀');await click('팀 만들기');has('모집 역할');
 await click('채팅');has('채팅방을 선택하세요.');
 await click('저장 목록');has('찜한 상품');
 await click('내 프로필');has('관심 분야');has('프로필 사진');
 await click('설정');has('차단 관리');has('이메일');
 await click('공지사항');has('이용 안내');await click('문의하기');has('문의 내용');
 await click('운영 관리');has('문의');
 await click('내 프로필');await click('로그아웃');await click('로그인');has('로그인');ok(!w.document.querySelector('.sidebar'),'login has no sidebar');
 await click('회원가입');ok(!w.document.querySelector('.sidebar'),'signup has no sidebar');has('비밀번호 재확인');ok(!!w.document.querySelector('.signup-email-row button:disabled'),'signup verification button requires configured SMTP');
 console.log('PASS: '+count+' UI render/navigation checks (JSDOM, mocked API; not screenshot testing)');dom.window.close();
})().catch(e=>{console.error(e);console.error(errors);console.error(w.document.body.textContent.slice(0,1800));dom.window.close();process.exitCode=1});
