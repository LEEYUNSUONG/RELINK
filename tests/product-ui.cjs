// JSDOM behavior checks with mocked HTTP, not a screenshot comparison.
const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..');
const {JSDOM,VirtualConsole}=require(path.join(root,'.local/ui-check/node_modules/jsdom'));
const errors=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));
const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc});
const w=dom.window;const catalog={'도서·문구':['전공책','필통'],'디지털·가전':['노트북','이어폰']};
let resolveAI,aiCalls=0,saved;
w.fetch=async(url,opts={})=>{
 if(url==='/api/market-codes')return {ok:true,status:200,json:async()=>catalog};
 if(url==='/api/csrf')return {ok:true,status:200,json:async()=>({headerName:'X-CSRF-TOKEN',token:'test'})};
 if(url==='/api/ai/classify-product'){aiCalls++;return new Promise(resolve=>{resolveAI=()=>resolve({ok:true,status:200,json:async()=>({available:true,category:'디지털·가전',subcategory:'이어폰',color:'보라색',modelCandidates:[{name:'삼성 갤럭시 버즈2 프로'},{name:'삼성 갤럭시 버즈2'},{name:'애플 에어팟 프로'}],categoryAlternatives:[{category:'도서·문구',subcategory:'필통'}]})});});}
 if(url.startsWith('/api/products')){saved=JSON.parse(opts.body);return {ok:true,status:200,json:async()=>({id:1,...saved})};}
 throw Error('Unexpected request '+url);
};
const entry=`import React from 'react';import {createRoot} from 'react-dom/client';import Editor from './frontend/src/ProductEditor.jsx';
function Photo({value,onChange}){return <button type="button" onClick={()=>onChange(value?'':'/api/uploads/00000000-0000-0000-0000-000000000001.jpg')}>{value?'사진 삭제':'사진 추가 테스트'}</button>}
createRoot(document.getElementById('root')).render(<Editor Photo={Photo} fallbackCategories={${JSON.stringify(catalog)}} cancel={()=>{}} done={x=>window.completed=x}/>);`;
const result=require(path.join(root,'frontend/node_modules/esbuild')).buildSync({stdin:{contents:entry,resolveDir:root,loader:'jsx'},bundle:true,write:false,format:'iife',nodePaths:[path.join(root,'frontend/node_modules')],define:{'process.env.NODE_ENV':'"production"'}});
w.eval(result.outputFiles[0].text);
const delay=()=>new Promise(r=>setTimeout(r,50));let count=0;
function ok(x,msg){if(!x)throw Error(msg);count++;}
function button(text){const b=[...w.document.querySelectorAll('button')].find(b=>b.textContent.trim()===text);ok(b,'button '+text);return b;}
async function click(text){button(text).click();await delay();ok(!errors.length,errors.join('\n'));}
function input(selector,value){const el=w.document.querySelector(selector);ok(el,selector);Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value').set.call(el,value);el.dispatchEvent(new w.Event('input',{bubbles:true}));el.dispatchEvent(new w.Event('change',{bubbles:true}));}
(async()=>{
 await delay();await click('사진 추가 테스트');ok(aiCalls===1,'upload starts AI');
 await click('디지털·가전›');await click('노트북');resolveAI();await delay();
 ok(button('노트북').classList.contains('selected'),'manual category retained during inference');
 await click('AI 카테고리 다시 분석');resolveAI();await delay();
 ok(button('이어폰').classList.contains('selected'),'AI auto-selects product subcategory');
 ok(w.document.querySelector('[name=title]').value==='보라색 이어폰','AI fills a title from color/category');
 ok(w.document.querySelectorAll('.market-title-suggestions button').length===2,'two grounded title suggestions');
 await click('이어폰 판매');ok(w.document.querySelector('[name=title]').value==='이어폰 판매','suggestion fills title');
 ok(w.document.body.textContent.includes('AI 브랜드·모델 후보'),'model choices visible only for supported family');
 await click('1순위 후보 · 삼성 갤럭시 버즈2 프로');
 ok(w.document.querySelector('[name=title]').value==='삼성 갤럭시 버즈2 프로 보라색','confirmed model updates the title');
 ok(w.document.querySelector('[aria-pressed=true]')?.textContent.includes('삼성 갤럭시 버즈2 프로'),'chosen model visibly selected');
 input('[aria-label="제품 모델 번호"]','A3053');await delay();
 ok(w.document.body.textContent.includes('애플 에어팟 4'),'known AirPods model code appears');
 await click('확인한 모델로 제목 설정');
 ok(w.document.querySelector('[name=title]').value==='애플 에어팟 4 보라색','verified model number can update title');
 const toggle=w.document.querySelector('[role=switch]');toggle.click();await delay();const calls=aiCalls;
 await click('사진 추가 테스트');ok(aiCalls===calls,'AI off suppresses classification');
 const ship=[...w.document.querySelectorAll('label')].find(x=>x.textContent.trim()==='택배').querySelector('input');ship.click();await delay();
 const direct=[...w.document.querySelectorAll('label')].find(x=>x.textContent.trim()==='직거래').querySelector('input');direct.click();await delay();
 w.document.querySelectorAll('.shipping-choice input')[1].click();await delay();
 await click('배송비 입력');ok(w.document.querySelector('[role=dialog]'),'shipping drawer opens');
 input('#shipping-drawer input','3500');await click('취소');
 await click('배송비 입력');ok(w.document.querySelector('#shipping-drawer input').value==='','cancel discards fee draft');
 input('#shipping-drawer input','3500');await click('적용하기');ok(!w.document.querySelector('[role=dialog]'),'apply closes drawer');
 ok(w.document.body.textContent.includes('일반택배 3,500원'),'applied fee summary');
 input('[name=title]','이어폰 테스트');input('[name=price]','65000');
 ok(w.document.querySelector('[name=price]').value==='65,000','price shows comma separators');
 const desc=w.document.querySelector('[name=description]');desc.value='검증 상품';
 w.document.querySelector('form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await delay();
 ok(saved.category==='디지털·가전 / 이어폰','canonical product category submitted');
 ok(saved.price===65000,'price is submitted as a plain number');
 ok(saved.shipping&& !saved.directTrade && saved.shippingFee===3500,'shipping-only payload');
 ok(saved.imageUrls.length===2,'multiple product photos submitted');
 ok(w.completed?.id===1,'save completion');ok(!errors.length,'no render errors');
 console.log('PASS: '+count+' product form/AI/manual edit/shipping drawer checks');dom.window.close();
})().catch(e=>{console.error(e);console.error(errors);console.error(w.document.body.textContent.slice(0,1600));dom.window.close();process.exitCode=1});
