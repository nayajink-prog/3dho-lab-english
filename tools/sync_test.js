const {chromium,devices}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto'),assert=require('assert');
/* 자동 백업 점검: 가짜 구글 시트로 실제 Code.gs를 돌리고, 앱을 폰 화면으로 열어 저장·복원·충돌을 확인. 실행: node tools/sync_test.js (playwright 필요) */
const R=require('path').resolve(__dirname,'..'),O=(process.env.SHOTS||require('os').tmpdir()+'/eng-sync-shots')+'/';fs.mkdirSync(O,{recursive:true});
/* ---- 가짜 구글: 시트·속성·드라이브 (글자 서식이 없으면 날짜·수식으로 바뀌는 것까지 흉내) ---- */
class Sheet{constructor(n){this.n=n;this.d=[];this.f={};this.mc=26;this.mr=1000}
 getLastRow(){return this.d.length}getLastColumn(){return Math.max(0,...this.d.map(r=>r.length))}getMaxColumns(){return this.mc}getMaxRows(){return this.mr}
 insertColumnsAfter(a,n){this.mc+=n}insertRowsAfter(a,n){this.mr+=n}setFrozenRows(){}deleteRow(r){this.d.splice(r-1,1)}
 getRange(r,c,h,w){const s=this;assert(c+w-1<=s.mc&&r+h-1<=s.mr,'범위 밖');return{setNumberFormat(f){this.f=f},setValues(v){v.forEach((row,i)=>row.forEach((x,j)=>{x=String(x);assert(x.length<=50000,'칸 한도');while(s.d.length<r+i)s.d.push([]);const rw=s.d[r+i-1];while(rw.length<c+j)rw.push('');rw[c+j-1]=this.f==='@'?x:/^\d{4}-\d\d-\d\d/.test(x)?new Date(x):/^[=+]/.test(x)?'#ERROR!':x}))},getValues(){return Array.from({length:h},(_,i)=>Array.from({length:w},(_,j)=>{const v=(s.d[r+i-1]||[])[c+j-1];return v===undefined?'':v}))}}}}
const sheets={},props={},files=[];let ans='',alerts=[];
const env={SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:n=>sheets[n]||null,insertSheet:n=>sheets[n]=new Sheet(n)}),flush(){},getUi:()=>({ButtonSet:{},Button:{OK:1,YES:2},prompt:()=>({getSelectedButton:()=>1,getResponseText:()=>ans}),alert:(a,b,c)=>{alerts.push(a);return 2},createMenu:()=>({addItem(){return this},addToUi(){}})})},
PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>{props[k]=v}})},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
ContentService:{MimeType:{JSON:1},createTextOutput:t=>({t,setMimeType(){return this}})},
Utilities:{getUuid:()=>crypto.randomUUID(),base64EncodeWebSafe:s=>Buffer.from(s).toString('base64').replace(/\+/g,'-').replace(/\//g,'_'),base64Encode:b=>Buffer.from(b).toString('base64'),base64Decode:s=>[...Buffer.from(s,'base64')],newBlob:(b,m,n)=>({b,m,n}),formatDate:()=>'2027-01-04 21:00'},
DriveApp:{getFolderById:()=>F,createFolder:()=>F}};
const mk=o=>({getName:()=>o.n,getSize:()=>o.b.length,setTrashed(){files.splice(files.indexOf(o),1)},getBlob:()=>({getContentType:()=>o.m,getBytes:()=>o.b})});const it=l=>{let i=0;return{hasNext:()=>i<l.length,next:()=>l[i++]}};
const F={isTrashed:()=>false,getId:()=>'f1',getFilesByName:n=>it(files.filter(x=>x.n===n).map(mk)),getFiles:()=>it(files.map(mk)),createFile:b=>files.push(b)};
vm.createContext(env);vm.runInContext(fs.readFileSync(R+'/sheet/Code.gs','utf8'),env);
const post=o=>JSON.parse(env.doPost({postData:{contents:JSON.stringify(o)}}).t);
let ok=0;const t=(n,c)=>{if(!c){console.log('실패',n);process.exitCode=1}else{ok++;console.log('통과',n)}};
ans='https://script.google.com/x';env.setup();t('틀린 주소 거절',!props.URL);
ans='https://script.google.com/macros/s/TESTDEPLOY/exec';env.setup();
const codes=sheets['연결 코드'].d.slice(1).map(r=>r[1]);const key=w=>props['KEY_'+w];
t('코드 두 개',codes.length===2&&codes[0]!==codes[1]);t('틀린 열쇠 거절',post({a:'info',key:'x'.repeat(64)}).error==='KEY');t('빈 열쇠 거절',post({a:'info'}).error==='KEY');
/* 서버 단독 */
const P=(w,o)=>post(Object.assign({a:'put',key:key(w),dev:'d1',base:0,at:'2027-01-04 21:00',day:'2027-01-04',n:10,sum:'s',memo:'J1:{}'},o));
const big='S1:'+'+=A'.repeat(40000);let r=P('dad',{memo:big});t('나눠 저장·그대로 읽기',r.ok&&post({a:'get',key:key('dad')}).memo===big);
t('다른 사람 기록 안 보임',post({a:'info',key:key('kid')}).latest===null);
r=P('dad',{base:1,n:12});t('같은 날은 한 줄',r.rev===2&&post({a:'info',key:key('dad')}).days.length===1);
t('응답을 못 받은 같은 폰은 통과',P('dad',{base:1,n:12}).ok);t('다른 폰은 멈춤',P('dad',{dev:'d2',base:0,n:12}).error==='NEWER');t('줄어들면 멈춤',P('dad',{base:3,n:2}).error==='SHRINK');
t('강제면 새 줄',P('dad',{base:3,n:2,force:true}).ok&&P('dad',{base:4,n:3}).ok&&post({a:'info',key:key('dad')}).days.some(d=>d.rev===3));
let base=5;for(let i=0;i<100;i++){const d=new Date(Date.UTC(2027,0,5+i)).toISOString().slice(0,10);base=P('dad',{base,day:d,at:d+' 21:00',n:20+i}).rev}
const D=post({a:'info',key:key('dad')}).days.map(d=>d.at.slice(0,10));t('100일 뒤 보관 '+D.length+'줄(30일+달마다)',D.length>=32&&D.length<=36&&D.includes('2027-01-31')&&D.includes('2027-02-28'));
t('녹음 올리고 받기',post({a:'rec',key:key('dad'),name:'t-2027-01',mime:'audio/mp4;codecs=x',b64:'AAEC'}).ok&&post({a:'recget',key:key('dad'),name:'t-2027-01'}).b64==='AAEC'&&post({a:'recs',key:key('kid')}).list.length===0);
Object.keys(sheets).forEach(k=>{if(k!=='연결 코드')delete sheets[k]});
/* ---- 앱 ---- */
http.createServer((q,a)=>{const f=path.join(R,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));fs.readFile(f,(e,b)=>{if(e){a.writeHead(404);return a.end()}a.writeHead(200,{'content-type':{'.html':'text/html','.js':'text/javascript','.json':'application/json'}[path.extname(f)]||'application/octet-stream'});a.end(b)})}).listen(8178);
(async()=>{const b=await chromium.launch();const er=[];let net=true,puts=0;const U='http://localhost:8178/';
const phone=async()=>{const {deviceScaleFactor,...dv}=devices['iPhone 13'];const c=await b.newContext({...dv,serviceWorkers:'block'});await c.route('https://script.google.com/**',x=>{if(!net)return x.abort();const body=JSON.parse(x.request().postData());if(body.a==='put')puts++;x.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify(post(body))})});const p=await c.newPage();p.on('pageerror',e=>er.push(e.message));return p};
const go=async(p,u)=>{await p.goto('about:blank');await p.goto(U+u);await p.waitForTimeout(300)};const main=p=>p.textContent('main');const shot=(p,n)=>p.screenshot({path:O+n+'.png'});
const A=await phone();await go(A,'index.html#settings');await shot(A,'1-connect');
await A.fill('textarea[aria-label="연결 코드"]','ENG1.abc');await A.click('text=연결하기');await A.waitForTimeout(200);t('틀린 코드 안내',(await main(A)).includes('맞지 않습니다'));
await A.fill('textarea[aria-label="연결 코드"]',codes[0]);await A.click('text=연결하기');await A.waitForTimeout(500);t('빈 폰은 안 올림',puts===0&&(await main(A)).includes('연결됐습니다'));
await go(A,'index.html#words');for(let i=0;i<8;i++){await A.click('.cover');await A.click('.grade .primary')}
await go(A,'index.html#settings');await A.waitForTimeout(2200);t('공부 뒤 자동 저장',puts===1&&(await main(A)).includes('모두 저장됨'));await shot(A,'2-saved');
await go(A,'index.html#home');await A.waitForTimeout(1800);t('바뀐 것 없으면 안 보냄',puts===1);t('홈에 마지막 백업',(await main(A)).includes('마지막 백업'));
/* 새 폰 복원 */
const wordsA=await A.evaluate(()=>localStorage.getItem('dad-eng'));
const N=await phone();await go(N,'index.html#settings');await N.fill('textarea[aria-label="연결 코드"]',codes[0]);await N.click('text=연결하기');await N.waitForTimeout(500);t('새 폰은 먼저 묻기',(await main(N)).includes('시트 기록으로 되살리기')&&puts===1);await shot(N,'3-restore');
await go(N,'index.html#home');t('홈에도 알림',(await main(N)).includes('어느 기록을 쓸지'));await shot(N,'4-home-alert');
await go(N,'index.html#settings');await N.click('text=시트 기록으로 되살리기');await N.waitForTimeout(1500);t('기록이 똑같이 돌아옴',(await N.evaluate(()=>localStorage.getItem('dad-eng')))===wordsA);t('홈에 단어 8개',/8\s*만난 단어/.test(await main(N)));await shot(N,'5-restored');
/* 새 폰에서 공부 → 예전 폰은 멈춤 */
await N.evaluate(()=>{const s=JSON.parse(localStorage.getItem('dad-eng'));s.words.zzz={box:1};localStorage.setItem('dad-eng',JSON.stringify(s))});await go(N,'index.html#home');await N.waitForTimeout(2000);
await A.evaluate(()=>{const s=JSON.parse(localStorage.getItem('dad-eng'));s.words.yyy={box:1};localStorage.setItem('dad-eng',JSON.stringify(s))});await go(A,'index.html#home');await A.waitForTimeout(2200);t('두 폰이면 멈추고 묻기(홈이 바로 바뀜)',(await main(A)).includes('어느 기록을 쓸지'));
await go(A,'index.html#settings');t('다른 기기 안내',(await main(A)).includes('다른 기기에서'));await shot(A,'6-two-phones');await A.click('text=시트 기록으로 되살리기');await A.waitForTimeout(1500);t('되살린 뒤 zzz 있음',(await A.evaluate(()=>localStorage.getItem('dad-eng'))).includes('zzz'));
await go(A,'index.html#settings');await A.click('text=되살리기 취소');await A.waitForTimeout(1200);t('되살리기 취소',(await A.evaluate(()=>localStorage.getItem('dad-eng'))).includes('yyy'));
/* 새로 시작 */
const Q=await phone();await go(Q,'index.html#settings');await Q.fill('textarea[aria-label="연결 코드"]',codes[0]);await Q.click('text=연결하기');await Q.waitForTimeout(400);await Q.click('text=새로 시작하기');await go(Q,'index.html#words');await Q.click('.cover');await Q.click('.grade .primary');await go(Q,'index.html#settings');await Q.waitForTimeout(2200);t('새로 시작하면 다시 안 묻고 저장',(await main(Q)).includes('모두 저장됨'));await Q.click('text=예전 기록 보기');await Q.waitForTimeout(500);t('예전 기록 목록',await Q.locator('text=되살리기').count()>=2);await shot(Q,'7-list');
/* 인터넷 끊김 */
net=false;await Q.evaluate(()=>{const s=JSON.parse(localStorage.getItem('dad-eng'));s.words.ooo={box:1};localStorage.setItem('dad-eng',JSON.stringify(s))});await go(Q,'index.html#home');await Q.waitForTimeout(2000);t('하루 못 보내면 조용히',!(await main(Q)).includes('백업이 안 되고'));
await Q.evaluate(()=>{const c=JSON.parse(localStorage.getItem('eng-sync'));c.since=Date.now()-4*864e5;localStorage.setItem('eng-sync',JSON.stringify(c))});await go(Q,'index.html#home');await Q.waitForTimeout(500);t('3일 넘으면 홈 알림',(await main(Q)).includes('백업이 안 되고'));await shot(Q,'8-late');
net=true;await go(Q,'index.html#home');await Q.waitForTimeout(2200);t('다시 되면 알림이 사라짐',!(await main(Q)).includes('백업이 안 되고'));
/* 학생: 문장 쓰기 */
const K=await phone();await go(K,'write.html#backup');await K.fill('textarea',codes[1]);await K.click('text=연결하기');await K.waitForTimeout(400);await go(K,'write.html#d9');await K.evaluate(()=>{const s=JSON.parse(localStorage.getItem('eng-write'));const d=Object.keys(s.log)[0];s.log[d].status='done';s.days[9]=d;localStorage.setItem('eng-write',JSON.stringify(s))});await go(K,'write.html#home');await K.waitForTimeout(2200);
t('학생 기록 한 줄',sheets['학생 기록']&&sheets['학생 기록'].d.length===2&&sheets['학생 기록'].d[1][1]==='문장 쓰기 Day 9');console.log(sheets['학생 기록'].d[1]);await shot(K,'9-write-home');await go(K,'write.html#backup');await shot(K,'10-write-backup');
/* 코드 교체 */
env.renew();await K.evaluate(()=>{const s=JSON.parse(localStorage.getItem('eng-write'));s.wrong.x=1;localStorage.setItem('eng-write',JSON.stringify(s))});await go(K,'write.html#home');await K.waitForTimeout(2200);t('막힌 코드 안내',(await main(K)).includes('연결 코드가 바뀌었습니다'));
await go(K,'write.html#backup');await K.fill('textarea',sheets['연결 코드'].d[2][1]);await K.click('text=연결하기');await K.waitForTimeout(700);t('새 코드로 묻지 않고 이어짐',(await main(K)).includes('모두 저장됨'));
/* 글 백업 */
await go(A,'index.html#settings');const tx=await A.inputValue('#backup');const G=await phone();await go(G,'index.html#settings');await G.fill('#backup',tx.slice(0,50));await G.click('text=붙여넣은 백업 불러오기');t('깨진 글 거절',(await main(G)).includes('백업 글이 아니거나'));await G.fill('#backup',tx);await G.click('text=붙여넣은 백업 불러오기');await G.waitForTimeout(1200);t('글 백업 복원',(await G.evaluate(()=>localStorage.getItem('dad-eng'))).includes('yyy'));
await go(G,'index.html#settings');await G.fill('#backup',wordsA);await G.click('text=붙여넣은 백업 불러오기');await G.waitForTimeout(1200);t('예전 형식 글도 복원',(await G.evaluate(()=>localStorage.getItem('dad-eng')))===wordsA);
for(const f of ['index.html?selftest']){await go(G,f);await G.waitForSelector('pre#selftest',{timeout:60000,state:'attached'});t('selftest',(await G.textContent('pre#selftest')).startsWith('ERRORS=0'))}
for(const [p,n] of [[A,'index.html#settings'],[K,'write.html#backup']]){await go(p,n);t('가로 넘침 없음 '+n,await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}
t('페이지 오류 0 '+er.join('|'),er.length===0);console.log('통과',ok);await b.close();process.exit()})().catch(e=>{console.log('중단',e.message);process.exit(1)});
