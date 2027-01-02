/* 통합 백업 점검(세 앱): 저장소 세 개를 eng-mid·math-eng·3dho-lab 이름으로 나란히 둔 곳에서 실행. 경로는 아래 R과 M을 맞춘다 */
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

let ok=0,bad=0;const t=(n,c)=>{c?ok++:(bad++,console.log('실패',n))};const SH=process.env.SH;
ans='https://script.google.com/macros/s/TESTDEPLOY/exec';env.setup();const C=Object.fromEntries(sheets['연결 코드'].d.slice(1).map(r=>[r[0],r[1]]));t('코드 이름',C['투자자산운용사']&&C['학생']&&C['차장님']);
const M={'3dho-lab-english':'eng-mid','3dho-lab-math':'math-eng','3dho-lab':'3dho-lab'};
http.createServer((q,a)=>{const u=decodeURIComponent(q.url.split('?')[0]).split('/');const f=path.join(require('path').resolve(__dirname,'../..'),M[u[1]]||'x',u.slice(2).join('/')||'index.html');fs.readFile(f,(e,b)=>{if(e){a.writeHead(404);return a.end()}a.writeHead(200,{'content-type':{'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css'}[path.extname(f)]||'application/octet-stream'});a.end(b)})}).listen(8191);
(async()=>{const b=await chromium.launch(),er=[];const B='http://localhost:8191/';
const phone=async()=>{const {deviceScaleFactor,...dv}=devices['iPhone 13'];const c=await b.newContext({...dv,serviceWorkers:'block'});await c.route('https://script.google.com/**',x=>x.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify(post(JSON.parse(x.request().postData())))}));const p=await c.newPage();p.on('pageerror',e=>er.push(e.message));return p};
const until=async(p,f,ms=9000)=>{const t0=Date.now();while(Date.now()-t0<ms){try{if(await p.evaluate(f))return true}catch(e){}await p.waitForTimeout(100)}return false};
const IN="document.querySelector('#engBox iframe').contentDocument";
const A=await phone();await A.goto(B+'3dho-lab-math/');await A.waitForTimeout(700);
t('새 폰 되살리기 단추',await until(A,"!!document.getElementById('stRestore')"));
await A.evaluate("(()=>{const p=newProfile('시험');p.diag={at:today()};p.intro=true;const q=p&&p.id?p:S.profiles[0];if(!S.profiles.includes(q))S.profiles.push(q);S.cur=q.id;q.char='빵';q.diag={at:today()};q.intro=true;G.UNITS.slice(0,3).forEach(u=>q.units[u.id].st='done');q.units[G.UNITS[3].id].st='learn';q.log[today()]={n:1};q.log['2026-12-30']={n:1};q.gallery=[{img:'data:image/jpeg;base64,AAAA',topic:'그림',date:today()}];save();['m3dho-news','m3dho-news-np','m3dho-news-rv','m3dho-news-fc'].forEach(k=>localStorage.setItem(k,'x'))})()");
await A.evaluate("location.hash='#eng'");await A.goto('about:blank');await A.goto(B+'3dho-lab-math/#eng');await A.waitForTimeout(700);t('이름 「영어」',await A.evaluate("document.querySelector('#app h1').textContent")==='영어');await A.screenshot({path:SH+'/in-0.png'});
await A.evaluate("document.querySelector('#tdEngOpen').click()");t('앱 안에서 열림',await until(A,"!!"+IN+".querySelector('main .panel')"));t('주소는 수학 그대로',(await A.evaluate('location.pathname')).includes('3dho-lab-math'));await A.waitForTimeout(600);await A.screenshot({path:SH+'/in-1.png'});
t('돌아가기 글이 하나',await A.evaluate("getComputedStyle("+IN+".querySelector('a.back')).display")==='none');
/* 연결: 틀 안 백업 화면 */
await A.evaluate(IN+".querySelector('.foot a').click()");t('백업 화면',await until(A,"!!"+IN+".querySelector('textarea')"));
const put=(p,code)=>p.evaluate("(()=>{const d="+IN+",x=d.querySelector('textarea');x.value="+JSON.stringify(code)+";[...d.querySelectorAll('button')].find(b=>b.textContent==='연결하기').click()})()");
await put(A,C['투자자산운용사']);t('다른 앱 코드 거절',await until(A,IN+".body.textContent.includes('「투자자산운용사」용입니다')"));
await put(A,C['학생']);t('연결·수학 포함 백업',await until(A,IN+".body.textContent.includes('모두 저장됨')&&"+IN+".body.textContent.includes('수학 2일')"));await A.screenshot({path:SH+'/in-2.png'});
/* 영어를 끝내고 돌아오기 */
await A.evaluate("localStorage.setItem('eng-write',JSON.stringify({v:2,log:{[today()]:{date:today(),day:'',status:'done',at:'x'}},days:{},wrong:{}}))");await A.evaluate("document.getElementById('engBack').click()");await A.waitForTimeout(500);
t('닫힘·홈으로',await A.evaluate("!document.getElementById('engBox')&&location.hash==='#home'"));t('코스 칸 채워짐',await A.evaluate("courseDay(P()).done.eng.ok===true&&courseSteps(P()).steps.find(x=>x.k==='eng').done===true"));await A.screenshot({path:SH+'/in-3.png'});
/* 페이지 안 「오늘 코스로」로도 닫힘 */
await A.evaluate("engOpen(ENG_URL)");await until(A,"!!"+IN+".querySelector('main .panel')");await A.waitForTimeout(300);await A.evaluate(IN+".querySelector('a[href*=\"3dho-lab-math\"]').click()");await A.waitForTimeout(400);t('영어 안 링크로 닫힘',await A.evaluate("!document.getElementById('engBox')"));
await A.evaluate("engOpen(ENG_URL)");await A.waitForTimeout(300);await A.evaluate("history.back()");await A.waitForTimeout(500);
/* 수학만 해도 백업됨 */
await A.goto('about:blank');await A.goto(B+'3dho-lab-math/');await A.waitForTimeout(600);await A.evaluate("P().log['2026-12-29']={n:1};save()");await A.goto('about:blank');await A.goto(B+'3dho-lab-math/');await A.waitForTimeout(2600);
const L=post({a:'info',key:props.KEY_kid}).latest;t('수학만 해도 백업 '+L.sum,L.sum.includes('수학 3일'));const saved=await A.evaluate("localStorage.getItem('m3dho-v1')");
/* 새 폰 되살리기: 수학 처음 화면에서 */
const N=await phone();await N.goto(B+'3dho-lab-math/');await until(N,"!!document.getElementById('stRestore')");await N.screenshot({path:SH+'/in-4.png'});await N.evaluate("document.getElementById('stRestore').click()");await until(N,"!!"+IN+".querySelector('textarea')");await put(N,C['학생']);
t('묻기',await until(N,IN+".body.textContent.includes('시트 기록으로 되살리기')"));await N.evaluate("[..."+IN+".querySelectorAll('button')].find(b=>b.textContent==='시트 기록으로 되살리기').click()");
t('수학이 돌아옴',await until(N,"!document.getElementById('engBox')&&S.profiles.length===1&&Object.keys(P().log).length===3"));await N.waitForTimeout(2200);
const a=JSON.parse(saved),n=JSON.parse(await N.evaluate("localStorage.getItem('m3dho-v1')"));t('수학 기록 같음(그림만 빠짐)',JSON.stringify(a.profiles.map(p=>[p.id,p.units,p.log,p.wrong]))===JSON.stringify(n.profiles.map(p=>[p.id,p.units,p.log,p.wrong]))&&Array.isArray(n.profiles[0].gallery)&&!n.profiles[0].gallery.length);t('영어도 돌아옴',await N.evaluate("engOf(today()).state==='done'"));
/* 같은 폰에서 되살려도 그림은 남음 */
await A.evaluate("engOpen('../3dho-lab-english/write.html?from=mid#backup')");await until(A,IN+".body.textContent.includes('예전 기록 보기')");await A.evaluate("P().log['2026-12-28']={n:1};save();document.querySelector('#engBox iframe').contentWindow.eval('ENGSYNC.restore()')");
t('되살리면 예전 값',await until(A,"!document.getElementById('engBox')&&!P().log['2026-12-28']&&P().gallery.length===1"));
/* 예전 백업(수학 없음)으로 되살려도 수학은 지우지 않음 */
post({a:'put',key:props.KEY_kid,dev:'zz',base:0,at:'2027-01-02 20:00',day:'2027-01-02',n:50,sum:'예전',memo:'J1:'+JSON.stringify({v:1,data:{'eng-mid':'{"v":1}'}}),force:true});await A.evaluate("engOpen('../3dho-lab-english/write.html?from=mid#backup')");await until(A,"!!"+IN+".querySelector('.panel')");await A.evaluate("document.querySelector('#engBox iframe').contentWindow.eval('ENGSYNC.restore()')");await A.waitForTimeout(1500);t('수학 없는 백업이 수학을 안 지움',await A.evaluate("Object.keys(P().log).length===3"));
/* 멈춤 알림 */
await A.evaluate("(()=>{const c=JSON.parse(localStorage.getItem('eng-sync'));c.st='ask';c.why='NEWER';localStorage.setItem('eng-sync',JSON.stringify(c));location.hash='#menu'})()");await A.waitForTimeout(300);await A.evaluate("location.hash='#home'");t('수학 홈에 멈춤 알림',await until(A,"!!document.getElementById('bkWarn')"));await A.screenshot({path:SH+'/in-7.png'});
/* 백업에 없는 사람의 그림은 취소하면 돌아옴 */
await A.evaluate("(()=>{const c=JSON.parse(localStorage.getItem('eng-sync'));c.st='on';localStorage.setItem('eng-sync',JSON.stringify(c));window.B4=localStorage.getItem('m3dho-v1');ENGSYNC.push=async()=>{}})()");const g=await A.evaluate("(()=>{const o=JSON.parse(localStorage.getItem('m3dho-v1'));return o.profiles[0].gallery.length})()");
const old={v:1,data:{'m3dho-v1':JSON.stringify({profiles:[{id:'zz',nick:'다른',units:{},log:{},wrong:[],sets:{},words:{}}],cur:'zz',set:{},queue:[]})}};post({a:'put',key:props.KEY_kid,dev:'zz',base:0,at:'2027-01-02 21:00',day:'2027-01-02',n:60,sum:'딴 사람',memo:'J1:'+JSON.stringify(old),force:true});
await A.goto(B+'3dho-lab-english/write.html?from=mid#backup');await A.waitForTimeout(500);await A.evaluate("ENGSYNC.restore()");await A.waitForTimeout(900);const mid2=await A.evaluate("JSON.parse(localStorage.getItem('m3dho-v1')).profiles[0].id");await A.evaluate("ENGSYNC.undo()");await A.waitForTimeout(900);t('취소하면 그림까지 돌아옴',mid2==='zz'&&g===1&&await A.evaluate("JSON.parse(localStorage.getItem('m3dho-v1')).profiles[0].gallery.length===1"));
/* 투운사 */
const T=await phone();await T.goto(B+'3dho-lab/#records');await T.waitForTimeout(900);t('투운사 백업 칸',await until(T,"!!document.querySelector('main textarea[aria-label=\"연결 코드\"],textarea[aria-label=\"연결 코드\"]')"));await T.evaluate("document.querySelector('textarea[aria-label=\"연결 코드\"]').scrollIntoView({block:'center'})");await T.screenshot({path:SH+'/in-5.png'});
await T.evaluate("S.prac.TAX={n:12,c:9,done:{a:1}};S.cards.c1={box:1};S.planDone['2027-01-02']=1;persist()");const tc=c=>T.evaluate("(()=>{const x=document.querySelector('textarea[aria-label=\"연결 코드\"]');x.value="+JSON.stringify(c)+";[...document.querySelectorAll('button')].find(b=>b.textContent==='연결하기').click()})()");
await tc(C['차장님']);t('투운사: 영어 코드 거절',await until(T,"document.body.textContent.includes('「차장님」용입니다')"));await tc(C['투자자산운용사']);t('투운사 저장',await until(T,"document.body.textContent.includes('모두 저장됨')"));const TL=post({a:'info',key:props.KEY_tus}).latest;t('투운사 요약 '+(TL||{}).sum,TL&&TL.sum==='푼 문제 12개 · 카드 1장 · 플랜 1일');await T.screenshot({path:SH+'/in-6.png'});t('투운사 가로 넘침',await T.evaluate('document.documentElement.scrollWidth<=innerWidth'));
const T2=await phone();await T2.goto(B+'3dho-lab/#records');await until(T2,"!!document.querySelector('textarea[aria-label=\"연결 코드\"]')");await T2.evaluate("(()=>{const x=document.querySelector('textarea[aria-label=\"연결 코드\"]');x.value="+JSON.stringify(C['투자자산운용사'])+";[...document.querySelectorAll('button')].find(b=>b.textContent==='연결하기').click()})()");await until(T2,"[...document.querySelectorAll('button')].some(b=>b.textContent==='시트 기록으로 되살리기')");await T2.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='시트 기록으로 되살리기').click()");t('투운사 되살리기',await until(T2,"S.prac.TAX&&S.prac.TAX.n===12&&S.planDone['2027-01-02']===1"));
t('차장님 영어 기록과 안 섞임',post({a:'info',key:props.KEY_dad}).latest===null);
t('페이지 오류 '+er.join('|'),!er.length);console.log('통과 '+ok+' · 실패 '+bad);await b.close();process.exit(bad?1:0)})().catch(e=>{console.log('중단',e.message,'통과',ok);process.exit(1)});