/* 3Dho LAB 자동 백업 v1.2 (2027-01-02) · 영어 화면 3개, 수학 아이 앱, 투자자산운용사 앱이 같이 쓴다.
   수학: 학생 코드로 연결된 폰에서는 수학 기록(m3dho-v1, 그림 갤러리는 뺌)도 함께 올린다. 백업에 수학이 없으면 폰의 수학은 그대로 두고, 있으면 수학 전체를 백업 것으로 바꾼다(되살리기 취소 가능).
   투자자산운용사: 불러오기 전에 window.SYNC_CFG = { k, data, who, sum }을 정해 따로 저장한다.
   연결 코드(웹앱 주소+열쇠)는 이 기기 localStorage 'eng-sync'에만 있고 코드·저장소에는 없다. 받는 쪽: sheet/Code.gs
   규칙: 빈 기록은 올리지 않는다 / 시트가 저장됐다고 답해야 「마지막 백업」을 바꾼다 / 다른 폰의 더 새로운 기록이 있으면 멈추고 묻는다. */
const ENGSYNC = (() => {
  const CFG = window.SYNC_CFG || null, K = CFG ? CFG.k : 'eng-sync', UNDO = K + '-undo', EDIT = K + '-edit', DATA = CFG ? CFG.data : ['dad-eng', 'eng-write', 'eng-mid', 'eng-v1', 'eng-fs', 'eng-theme'], MAIN = CFG ? DATA : DATA.slice(0, 4);
  const WHO = CFG ? [CFG.who] : ['dad', 'kid'], NAMES = { dad: '차장님', kid: '학생', tus: '투자자산운용사' }, MATH = 'm3dho-v1';
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }, del: k => { try { localStorage.removeItem(k); } catch (e) { } } };
  const conf = () => { try { return JSON.parse(ls.get(K) || 'null'); } catch (e) { return null; } };
  const save = c => ls.set(K, JSON.stringify(c));
  const parse = k => { try { return JSON.parse(ls.get(k) || 'null'); } catch (e) { return null; } };
  const p2 = n => String(n).padStart(2, '0');
  const now = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  const short = at => { const m = /^\d{4}-(\d\d)-(\d\d) (\d\d:\d\d)/.exec(at || ''); return m ? `${+m[1]}/${+m[2]} ${m[3]}` : ''; };
  const hash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36) + s.length.toString(36); };
  const len = o => o && typeof o === 'object' ? Object.keys(o).length : 0;

  /* 기록 모으기: n = 기록이 얼마나 있는지(줄어듦 감지용), sum = 사람이 읽는 요약 */
  /* 수학 기록: 그림은 커서 빼고, 공부한 날 수를 센다 */
  const isKid = () => !CFG && (conf() || {}).w === 'kid';
  function mathPack() { const o = parse(MATH); if (!o || !Array.isArray(o.profiles) || !o.profiles.length) return null; o.profiles.forEach(p => { delete p.gallery; }); return { raw: JSON.stringify(o), days: Math.max(0, ...o.profiles.map(p => len(p.log))) }; }
  function mathPut(raw) {
    const o = JSON.parse(raw), cur = parse(MATH) || {}, gal = parse(K + '-gal') || {}; (cur.profiles || []).forEach(p => { if (len(p.gallery)) gal[p.id] = p.gallery; });
    (o.profiles || []).forEach(p => { p.gallery = gal[p.id] || []; delete gal[p.id]; }); if (len(gal)) ls.set(K + '-gal', JSON.stringify(gal)); else ls.del(K + '-gal');   /* 백업에 없는 사람의 그림은 취소할 때를 위해 따로 둠 */
    ls.set(MATH, JSON.stringify(o)); }
  function collect() {
    const data = {}; DATA.forEach(k => { const v = ls.get(k); if (v != null) data[k] = v; });
    if (CFG) { const s = CFG.sum(parse(DATA[0]) || {}); return { data, n: s.n, sum: s.sum, h: hash(MAIN.map(k => data[k] || '').join('\n')) }; }
    const mt = isKid() ? mathPack() : null; if (mt) data[MATH] = mt.raw;
    const d = parse('dad-eng') || {}, w = parse('eng-write') || {}, m = parse('eng-mid') || {}, b = parse('eng-v1') || {};
    const words = len(d.words) + len(m.words), days = new Set([...Object.keys(d.daily || {}), ...Object.keys(w.log || {}), ...Object.keys(m.daily || {})]).size;
    const biz = Object.values(b).reduce((a, x) => a + len(x), 0);
    const n = (mt ? mt.days : 0) + words + days + len(d.tests) + len(d.roles) + len(d.books) + len(d.talks) + len(d.ttests) + (d.diag ? 1 : 0) + len(w.days) + biz;
    return { data, n, sum: `단어 ${words}개 · 공부한 날 ${days}일` + (len(w.days) ? ` · 문장 쓰기 ${len(w.days)}일` : '') + (mt ? ` · 수학 ${mt.days}일` : ''), h: hash(MAIN.map(k => data[k] || '').concat(mt ? mt.raw : []).join('\n')) };
  }
  /* 학생 기록 줄: 최근 14일 (같은 날·같은 것은 시트에서 한 줄로 합침) */
  function rows() {
    const w = parse('eng-write') || {}, d = parse('dad-eng') || {}, m = parse('eng-mid') || {}, out = [], from = new Date(Date.now() - 14 * 864e5), f = `${from.getFullYear()}-${p2(from.getMonth() + 1)}-${p2(from.getDate())}`;
    Object.values(w.log || {}).forEach(x => { if (x.date >= f && x.day) out.push({ date: x.date, what: `문장 쓰기 Day ${x.day}`, prog: x.status === 'done' ? `${len(w.days)}/43일` : '하다 멈춤' }); });
    Object.entries(d.daily || {}).forEach(([k, x]) => { if (k >= f && x && x.story) out.push({ date: k, what: '이야기 듣기', prog: `들은 이야기 ${len((d.stories || {}).ep)}편` }); });
    (m.rows || []).forEach(x => { if (x.date >= f) out.push(x); });   /* mid.html 오늘 10분 */
    return out;
  }
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const pipe = async (u8, T) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(T)).arrayBuffer());
  async function pack(o) { const j = JSON.stringify(o); if (typeof CompressionStream === 'undefined') return 'J1:' + j; return 'S1:' + b64(await pipe(new TextEncoder().encode(j), new CompressionStream('deflate-raw'))); }
  async function unpack(m) { if (m.startsWith('J1:')) return JSON.parse(m.slice(3)); if (!m.startsWith('S1:')) throw new Error('형식'); const s = atob(m.slice(3)), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return JSON.parse(new TextDecoder().decode(await pipe(u, new DecompressionStream('deflate-raw')))); }

  function readCode(t) {
    const m = /ENG1\.([\w-]+)/.exec(String(t || '').replace(/\s+/g, '')); if (!m) return null;
    try { const o = JSON.parse(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))); return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(o.u) && /^\w{32,}$/.test(o.k) && NAMES[o.w] ? o : null; } catch (e) { return null; }
  }
  async function call(c, body, leaving) {
    const s = JSON.stringify(Object.assign({ key: c.k }, body)), ac = new AbortController(), t = setTimeout(() => ac.abort(), 45000);
    try { const r = await fetch(c.u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: s, signal: ac.signal, keepalive: !!leaving && s.length < 60000 }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); }
  }

  let busy = false, timer = null, leavingPage = false; const subs = new Set(); const tell = () => subs.forEach(f => { try { f(); } catch (e) { } });
  /* c.st: 'on' 정상 / 'ask' 고르기 전(올리지 않음). c.why: NEWER·SHRINK·FIRST */
  async function push(o = {}) {
    if (/[?&](selftest|date=|view=)/.test(location.search) && !window.SYNCTEST) return false;   /* 점검용 화면에서는 보내지 않음 */
    const c = conf(); if (!c || busy || leavingPage || (c.st !== 'on' && !o.force)) return false;
    const g = collect(); if (!g.n) return false;
    const force = !!(o.force || c.fresh);   /* fresh: 「새로 시작」을 고른 뒤 첫 백업 */
    if (g.h === c.h && !o.force) return true;
    if (!c.since) { c.since = Date.now(); save(c); }
    if (!navigator.onLine) return false;
    busy = true; tell();
    try {
      const at = now(), j = await call(c, { a: 'put', dev: c.dev, base: c.rev || 0, at, day: at.slice(0, 10), ver: api.ver, sum: g.sum, n: g.n, memo: await pack({ v: 1, at, data: g.data }), rows: c.w === 'kid' ? rows() : [], force }, o.leaving);
      const x = conf(); if (!x || x.k !== c.k) return false;
      if (j.ok) Object.assign(x, { st: 'on', why: '', rev: j.rev, at, h: g.h, since: 0, err: '', fresh: false });
      else if (j.error === 'NEWER' || j.error === 'SHRINK') Object.assign(x, { st: 'ask', why: j.error, latest: j.latest });
      else x.bad = j.error === 'KEY', x.err = j.error === 'KEY' ? '연결 코드가 바뀌었습니다. 새 코드를 넣어 주세요.' : '시트가 저장하지 못했습니다 (' + j.error + ').';
      save(x); return !!j.ok;
    } catch (e) { const x = conf(); if (x) { x.err = '시트에 닿지 못했습니다. 다음에 다시 보냅니다.'; save(x); } return false; }
    finally { busy = false; tell(); }
  }
  /* ===== 녹음: 차장님 코드로 연결된 폰만. 이 기기 IndexedDB의 녹음을 드라이브 비공개 폴더에 올리고, 이 폰에 없는 녹음은 내려받는다. 폰의 녹음을 덮거나 지우지 않는다.
     c.recs[열쇠] = { s: 올린 크기, n: 드라이브 이름 }. 다른 기기가 같은 이름으로 다른 녹음을 올려 두었으면 덮지 않고 이름 뒤에 -2를 붙인다 */
  const recOn = () => { const c = conf(); return !!(!CFG && c && c.w === 'dad' && c.st === 'on' && !c.bad); };
  let recBusy = false, recInfo = null, recAgain = false;
  const recDo = (mode, f) => new Promise((res, rej) => { const r = indexedDB.open('dad-eng-rec', 1); r.onupgradeneeded = () => r.result.createObjectStore('rec'); r.onerror = () => rej(r.error); r.onsuccess = () => { const db = r.result, q = f(db.transaction('rec', mode).objectStore('rec')); q.onsuccess = () => { res(q.result); db.close(); }; q.onerror = () => { rej(q.error); db.close(); }; }; });
  async function recSync() {
    if (/[?&](selftest|date=|view=)/.test(location.search) && !window.SYNCTEST) return false;
    if (!recOn() || leavingPage) return false; if (recBusy) { recAgain = true; return false; }
    if (!navigator.onLine) { recInfo = { err: '인터넷이 연결되면 녹음을 저장합니다.' }; tell(); return false; }
    recBusy = true; recAgain = false; const k0 = conf().k; let err = '', bad = 0, total = 0, got = 0;
    const ask = async body => { const j = await call(conf(), body); if (!j.ok) throw new Error(j.error); return j; };
    const mark = (key, v) => { const c = conf(); if (!c || c.k !== k0) throw new Error('바뀜'); c.recs = Object.assign({}, c.recs, { [key]: v }); save(c); };
    try {
      const keys = await recDo('readonly', s => s.getAllKeys()), blobs = {}; for (const k of keys) blobs[k] = await recDo('readonly', s => s.get(k)); total = keys.length;
      const marks = () => (conf() || {}).recs || {}, todo = keys.filter(k => blobs[k] && (marks()[k] || {}).s !== blobs[k].size);
      if (todo.length || !conf().recPulled) {
        const far = {}; (await ask({ a: 'recs' })).list.forEach(x => { far[x.name] = x.size; });
        for (const k of todo) try {   /* 하나가 안 돼도 나머지는 계속 */
          const b = blobs[k], old = (marks()[k] || {}).n; let n = old || k; if (!old) for (let i = 2; far[n] != null && far[n] !== b.size; i++) n = k + '-' + i;
          if (old || far[n] !== b.size) await ask({ a: 'rec', name: n, mime: b.type, b64: b64(new Uint8Array(await b.arrayBuffer())) });
          far[n] = b.size; const now = await recDo('readonly', s => s.get(k)); mark(k, { s: now && now.size === b.size && !recAgain ? b.size : -1, n });   /* 올리는 사이 다시 녹음했으면 한 번 더 */
        } catch (e) { bad++; }
        const mine = new Set(Object.values(marks()).map(x => x.n));
        for (const n of Object.keys(far)) if (!mine.has(n)) try {
          const j = await ask({ a: 'recget', name: n }), s = atob(j.b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
          const b = new Blob([u], { type: j.mime }), key = keys.includes(n) ? n + '-old' : n; await recDo('readwrite', s => s.add(b, key)); mark(key, { s: b.size, n }); got++; total++;   /* 이 폰에 같은 이름이 있으면 「예전」으로 따로 둔다 */
        } catch (e) { bad++; }
        const c = conf(); if (c && c.k === k0 && !bad) { c.recPulled = true; save(c); }
      }
      if (bad) err = `녹음 ${bad}개를 아직 맞추지 못했습니다. 다음에 다시 합니다.`;
    } catch (e) { err = '녹음을 저장하지 못했습니다. 다음에 다시 보냅니다.'; }
    recBusy = false; recInfo = { total, got, err }; tell(); if (recAgain && !err) return recSync(); return !err;
  }
  /* 새로 녹음했을 때: 크기가 우연히 같아도 다시 올리게 표시를 지운다 */
  function recTouch(key) { const c = conf(); if (c && c.recs && c.recs[key]) { c.recs[key].s = -1; save(c); } return recSync(); }

  async function connect(text) {
    const o = readCode(text); if (!o) return '연결 코드가 맞지 않습니다. ENG1. 로 시작하는 한 줄을 통째로 붙여 넣어 주세요.';
    if (!WHO.includes(o.w)) return `이 코드는 「${NAMES[o.w]}」용입니다. 「3Dho 연결 코드」 시트에서 「${WHO.map(w => NAMES[w]).join('」나 「')}」 줄을 복사해 주세요.`;
    let j; try { j = await call(o, { a: 'info' }); } catch (e) { return '시트에 닿지 못했습니다. 인터넷을 확인하고 다시 눌러 주세요.'; }
    if (!j.ok) return j.error === 'KEY' ? '예전 코드입니다. 「3Dho 연결 코드」 시트에서 다시 복사해 주세요.' : '시트가 답하지 못했습니다 (' + j.error + ').';
    const old = conf(), dev = (old && old.dev) || Math.random().toString(36).slice(2, 10), mine = j.latest && (j.latest.dev === dev || (old && old.w === j.who && old.st === 'on' && old.rev === j.latest.rev));
    save({ u: o.u, k: o.k, w: j.who, dev, rev: mine ? j.latest.rev : 0, at: mine ? j.latest.at : '', h: '', st: j.latest && !mine ? 'ask' : 'on', why: j.latest && !mine ? 'FIRST' : '', latest: j.latest, since: 0, err: '' });
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { }
    if (conf().st === 'on') { await push(); recSync(); } tell(); return '';
  }
  async function restore(rev) {
    const c = conf(); if (!c) return '연결이 없습니다.';
    let j, o; try { j = await call(c, { a: 'get', rev: rev || 0 }); } catch (e) { return '시트에 닿지 못했습니다. 다시 눌러 주세요.'; }
    if (!j.ok) return '되살릴 기록을 찾지 못했습니다.';
    try { o = await unpack(j.memo); MAIN.concat(MATH).forEach(k => { if (o.data[k] != null) JSON.parse(o.data[k]); }); } catch (e) { return '기록을 풀지 못했습니다. 폰의 기록은 그대로입니다.'; }
    const before = collect();
    if (before.n && !ls.set(UNDO, JSON.stringify({ at: now(), sum: before.sum, data: before.data }))) return '저장 공간이 부족합니다. 폰의 기록은 그대로입니다.';
    leavingPage = true;
    apply(o.data); const latest = c.latest && c.latest.rev > j.rev ? c.latest.rev : j.rev;
    save(Object.assign(conf() || c, { recPulled: false, st: 'on', why: '', rev: latest, at: j.at, h: collect().h, since: 0, err: '' }));
    location.hash = 'home'; location.reload(); return '';
  }
  function apply(data) { DATA.forEach(k => { if (data[k] != null) ls.set(k, data[k]); else if (MAIN.includes(k)) ls.del(k); }); if (isKid() && data[MATH] != null) mathPut(data[MATH]); }
  function undo() { const u = parse(UNDO), c = conf(); if (!u) return; leavingPage = true; apply(u.data); ls.del(UNDO); if (c) { c.h = ''; save(c); } location.hash = 'home'; location.reload(); }
  function touch() { if (!leavingPage) ls.set(EDIT, now()); const c = conf(); if (!c || c.st !== 'on' || leavingPage) return; clearTimeout(timer); timer = setTimeout(() => push(), 15000); }

  /* 비상용 글 백업: 문장 쓰기까지 함께. 예전 글(단어 기록만)도 읽는다 */
  const exportText = () => JSON.stringify({ eng: 2, at: now(), data: collect().data });
  function importText(t) {
    let j; try { j = JSON.parse(t); } catch (e) { return '백업 글이 아니거나 일부가 빠졌습니다.'; }
    let data; if (j && j.eng === 2 && j.data) data = j.data; else if (j && j.v === 1 && j.words) data = Object.assign(collect().data, { 'dad-eng': JSON.stringify(j) }); else return '백업 글이 아닙니다.';
    try { MAIN.forEach(k => { if (data[k] != null) JSON.parse(data[k]); }); } catch (e) { return '백업 글이 깨졌습니다. 폰의 기록은 그대로입니다.'; }
    const before = collect(); if (before.n && !ls.set(UNDO, JSON.stringify({ at: now(), sum: before.sum, data: before.data }))) return '저장 공간이 부족합니다.';
    leavingPage = true; apply(data); const c = conf(); if (c) { c.h = ''; save(c); } location.hash = 'home'; location.reload(); return '';
  }

  /* ===== 화면 ===== */
  const E = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const B = (x, c, f) => { const b = E('button', c, x); b.type = 'button'; b.onclick = f; return b; };
  const late = c => !!(c && c.since && Date.now() - c.since > 3 * 864e5);
  const line = () => { const c = conf(); return !c ? '기록은 이 기기에만 저장돼요' : c.st === 'ask' ? '백업이 멈춰 있어요' : c.at ? '마지막 백업 ' + short(c.at) : '아직 백업 전이에요'; };
  /* 홈에 띄울 알림: 고를 것이 있거나 3일 넘게 못 보냈을 때만 */
  function alertBox(href) {
    const w = E('div'); const draw = () => { if (w.dataset.on && !w.isConnected) { subs.delete(draw); return; } w.textContent = ''; const x = alertIn(href); w.hidden = !x; if (x) w.append(x); };
    draw(); subs.add(draw); setTimeout(() => { w.dataset.on = '1'; }, 0); return w;
  }
  function alertIn(href) {
    const c = conf(); if (!c || !(c.st === 'ask' || (late(c) && c.err) || /연결 코드/.test(c.err || ''))) return null;
    const p = E('div', 'panel on'); p.append(E('h3', '', c.st === 'ask' ? '어느 기록을 쓸지 골라 주세요' : '백업이 안 되고 있어요'), E('p', 'small muted', c.st === 'ask' ? '고를 때까지 백업을 멈춥니다. 폰의 기록은 그대로 있습니다.' : c.err || '3일 넘게 시트에 저장하지 못했습니다. 인터넷을 확인해 주세요.'));
    const a = E('a', 'btn primary', '백업 확인하기'); a.href = href; p.append(a); return p;
  }
  function panel() {
    const p = E('div', 'panel'); let msg = '';
    const draw = () => {
      if (!p.isConnected && p.dataset.on) { subs.delete(draw); return; }
      const c = conf(), g = collect(), u = parse(UNDO); p.textContent = ''; p.append(E('h3', '', '자동 백업'));
      const m = E('p', 'small', msg); m.setAttribute('role', 'status'); const say = t => { msg = t; m.textContent = t; };
      const act = (b, f, wait) => { const r = b.closest('.panel'); r.querySelectorAll('button').forEach(x => x.disabled = true); say(wait); f().then(t => { msg = t || ''; draw(); }); };
      if (!c || c.bad) {
        p.append(E('p', 'small muted', c ? '연결 코드가 바뀌었습니다. 새 코드를 넣으면 이어서 저장합니다. 폰의 기록은 그대로 있습니다.' : '연결하면 공부한 기록이 개인 구글 시트에 자동으로 저장됩니다. 폰을 바꿔도 같은 코드로 되살릴 수 있습니다.' + (CFG ? '' : ' 차장님 코드로 연결하면 30초 녹음도 드라이브에 저장됩니다.')));
        const t = E('textarea'); t.rows = 3; t.placeholder = 'ENG1. 로 시작하는 연결 코드'; t.setAttribute('aria-label', '연결 코드'); t.autocapitalize = 'off'; t.spellcheck = false; t.style.cssText = 'width:100%;font-size:max(17px,calc(16px / var(--zoom,1)));border:1px solid var(--line);border-radius:10px;padding:10px;background:var(--surface);color:var(--ink)';
        const b = B('연결하기', 'primary', () => act(b, () => connect(t.value), '연결하는 중입니다.')); p.append(t, b);
      } else if (c.st === 'ask') {
        const L = c.latest || {}, why = c.why === 'SHRINK' ? '이 폰의 기록이 시트보다 많이 적습니다.' : c.why === 'NEWER' ? '다른 기기에서 올린 더 새로운 기록이 있습니다.' : '시트에 저장된 기록이 있습니다.';
        p.append(E('p', 'small', why + ' 어느 쪽을 쓸까요?'), E('p', 'small', `시트: ${short(L.at)} · ${L.sum || ''}`), E('p', 'small', `이 폰: ${g.n ? (ls.get(EDIT) ? short(ls.get(EDIT)) + ' · ' : '') + g.sum : '기록 없음'}`));
        const a = B('시트 기록으로 되살리기', 'primary', () => act(a, () => restore(L.rev), '되살리는 중입니다.')); p.append(a);
        if (g.n) { const b = B('이 폰 기록을 쓰기', '', () => act(b, () => push({ force: true }).then(ok => ok ? '이 폰 기록을 올렸습니다. 시트의 예전 기록도 30일 동안 남습니다.' : '올리지 못했습니다. 다시 눌러 주세요.'), '올리는 중입니다.')); p.append(b); }
        else { const b = B('새로 시작하기', '', () => { const x = conf(); Object.assign(x, { st: 'on', why: '', rev: (x.latest || {}).rev || 0, fresh: true }); save(x); msg = '새로 시작합니다. 시트의 예전 기록도 30일 동안 남습니다.'; draw(); }); p.append(b); }
      } else {
        const un = g.n && g.h !== c.h; p.append(E('p', 'small', c.at ? `마지막 백업 ${short(c.at)}${un ? ' · 아직 안 보낸 기록이 있어요' : ' · 모두 저장됨'}` : g.n ? '아직 백업 전입니다.' : '연결됐습니다. 공부를 하면 저장됩니다.'), E('p', 'small muted', `${NAMES[c.w]} 기록으로 연결됨 · ${g.sum}`));
        if (c.err) p.append(E('p', 'small', c.err));
        if (recOn()) {
          const R = recInfo; p.append(E('p', 'small', recBusy ? '녹음을 맞추는 중입니다.' : !R ? '녹음을 확인하고 있습니다.' : R.err ? '녹음: ' + R.err : !R.total ? '녹음: 아직 없습니다.' : `녹음 ${R.total}개 · 모두 드라이브에 저장됨` + (R.got ? ` · ${R.got}개를 이 폰으로 받았습니다` : '')));
          const q = B('녹음 저장하고 받기', 'sm', () => { const x = conf(); x.recPulled = false; save(x); recSync(); tell(); }); q.disabled = recBusy; p.append(q); if (!R && !recBusy) setTimeout(recSync, 0);
        }
        const r = E('div', 'row'), b = B('지금 백업', 'primary', () => act(b, () => push().then(ok => ok ? '저장했습니다.' : conf().st === 'ask' ? '' : '저장하지 못했습니다.'), '보내는 중입니다.')); if (!g.n) b.disabled = true;
        const o = B('예전 기록 보기', '', () => act(o, () => call(conf(), { a: 'info' }).then(j => { if (!j.ok) return '불러오지 못했습니다.'; days = j.days.slice(0, 40); return ''; }).catch(() => '시트에 닿지 못했습니다.'), '불러오는 중입니다.')); r.append(b, o); p.append(r);
        if (days) { const l = E('div', 'list'); if (!days.length) l.append(E('p', 'small muted', '저장된 기록이 없습니다.')); days.forEach(d => { const it = E('div', 'row'); const s = E('span', 'small', `${short(d.at)} · ${d.sum}`); s.style.flex = '1'; it.style.cssText = 'padding:5px 0;border-top:1px solid var(--line)'; let sure = false; const x = B('되살리기', 'sm', () => { if (!sure) { sure = true; x.textContent = '한 번 더 누르기'; return; } act(x, () => restore(d.rev), '되살리는 중입니다.'); }); it.append(s, x); l.append(it); }); p.append(l); }
      }
      if (u) p.append(E('p', 'small muted', `되살리기 전 기록(${short(u.at)} · ${u.sum})을 보관하고 있습니다.`), B('되살리기 취소', '', undo));
      if (c) { let sure = false; const x = B('연결 끊기', 'sm', () => { if (!sure) { sure = true; x.textContent = '한 번 더 누르면 끊습니다'; return; } ls.del(K); days = null; msg = '연결을 끊었습니다. 폰과 시트의 기록은 그대로입니다.'; draw(); }); p.append(x); }
      p.append(m); p.dataset.on = p.isConnected ? '1' : p.dataset.on || '';
    };
    let days = null; draw(); subs.add(draw); setTimeout(() => { p.dataset.on = '1'; }, 0); return p;
  }

  addEventListener('online', () => { push(); recSync(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') push({ leaving: true }); });
  addEventListener('load', () => setTimeout(() => push().then(recSync), 1500));
  const api = { ver: CFG ? CFG.ver : '수학', touch, push, panel, alertBox, line, exportText, importText, connect, restore, undo, recOn, recTouch, _: { collect, rows, pack, unpack, readCode, conf } };
  return api;
})();
