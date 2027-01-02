/**
 * 기존 「3Dho 수학 기록」 시트에 더하는 백업 기능 v1.2 · 2027-01-02
 * 원래 스크립트는 그대로 두고 이 파일만 새로 추가한다. 원래 doPost의 첫 줄에 아래 한 줄을 넣는다.
 *   var eng = ENGB.post(arguments[0]); if (eng) return eng;
 * sheet/Code.gs에서 만든 파일(같은 기능). 비밀값은 여기에 없다: 스크립트 속성과 나만 보는 「3Dho 연결 코드」 시트에만 있다.
 * 새 탭: 「백업」(숨김) · 「영어 기록」. 「기록」 등 원래 탭은 건드리지 않는다.
 */
var ENGB = (function () {
var VER = 'v1.2', PEOPLE = { dad: '차장님', kid: '학생', tus: '투자자산운용사' };
var T_CODE = '3Dho 연결 코드 (나만 보기)', T_BACK = '백업', T_LOG = '영어 기록', FOLDER = '3Dho English 녹음';
var H_BACK = ['사람', '날짜', '번호', '시각', '기기', '앱 버전', '요약', '크기', '조각들'], FIX = 8;
var H_LOG = ['날짜', '한 것', '맞은 수', '전체', '분', '진도', '받은 시각'];
var CHUNK = 45000, KEEP_DAYS = 30, MAX_MEMO = 900000;

/* 원래 스크립트의 속성과 섞이지 않게 앞에 ENG_를 붙인다 */
function props_() {
  var p = PropertiesService.getScriptProperties();
  return { getProperty: function (k) { return p.getProperty('ENG_' + k); }, setProperty: function (k, v) { p.setProperty('ENG_' + k, v); } };
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function tab_(name, head) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.getRange(1, 1, 1, head.length).setValues([head]); sh.setFrozenRows(1); if (name === T_BACK) sh.hideSheet(); }
  return sh;
}
/* 글자 그대로 저장: 날짜로 바뀌거나 = + 로 시작해 수식이 되는 일을 막는다 */
function write_(sh, row, vals) {
  var need = vals.length - sh.getMaxColumns(); if (need > 0) sh.insertColumnsAfter(sh.getMaxColumns(), need);
  if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 20);
  var r = sh.getRange(row, 1, 1, vals.length); r.setNumberFormat('@'); r.setValues([vals.map(String)]);
}

function setup() {
  var ui = SpreadsheetApp.getUi(), a = ui.prompt('웹앱 주소', '「배포 관리」에서 복사한 웹 앱 URL을 붙여 넣어 주세요. (https://script.google.com/ 으로 시작하고 /exec 로 끝남)', ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  var url = String(a.getResponseText() || '').trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) { ui.alert('주소가 맞지 않습니다. /exec 로 끝나는 주소를 복사하고 engSetup을 다시 실행해 주세요.'); return; }
  props_().setProperty('URL', url);
  Object.keys(PEOPLE).forEach(function (w) { if (!props_().getProperty('KEY_' + w)) props_().setProperty('KEY_' + w, newKey_()); });
  codes_(); folder_();
  ui.alert('연결 코드가 준비됐습니다. 「' + T_CODE + '」 시트가 드라이브에 있습니다. 열어서 복사해 폰의 설정에 붙여 넣어 주세요.');
}
function renew() {
  var ui = SpreadsheetApp.getUi();
  if (!props_().getProperty('URL')) { ui.alert('먼저 engSetup을 실행해 주세요.'); return; }
  if (ui.alert('새 코드로 바꾸기', '예전 코드는 바로 막힙니다. 폰마다 새 코드를 다시 넣어야 합니다. 바꿀까요?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  Object.keys(PEOPLE).forEach(function (w) { props_().setProperty('KEY_' + w, newKey_()); });
  codes_(); ui.alert('새 코드를 만들었습니다. 기록은 그대로 있습니다.');
}
function status() {
  var t = Object.keys(PEOPLE).map(function (w) { var l = latest_(w); return PEOPLE[w] + ': ' + (l ? '마지막 백업 ' + l.at + ' · ' + l.sum : '아직 백업 없음'); });
  SpreadsheetApp.getUi().alert('영어 백업 ' + VER + '\n\n' + t.join('\n'));
}
function newKey_() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); }
/* 기록 시트는 가족과 공유돼 있으므로 코드는 나만 보는 새 시트에 따로 둔다 */
function codeTab_() {
  var id = props_().getProperty('CODE_SHEET'); if (id) { try { return SpreadsheetApp.openById(id).getSheets()[0]; } catch (x) { } }
  var ss = SpreadsheetApp.create(T_CODE); props_().setProperty('CODE_SHEET', ss.getId()); return ss.getSheets()[0];
}
function codes_() {
  var sh = codeTab_(), url = props_().getProperty('URL'), i = 1;
  write_(sh, i++, ['누구', '연결 코드 (칸을 눌러 통째로 복사)', '주의']);
  Object.keys(PEOPLE).forEach(function (w) {
    var c = 'ENG1.' + Utilities.base64EncodeWebSafe(JSON.stringify({ u: url, k: props_().getProperty('KEY_' + w), w: w })).replace(/=+$/, '');
    write_(sh, i++, [PEOPLE[w], c, '비밀번호처럼 다뤄 주세요. 이 시트는 다른 사람과 공유하지 마세요.']);
  });
}

/* ===== 앱이 부르는 곳 ===== */
function who_(key) {
  key = String(key || ''); if (key.length < 32) return null;
  var w = Object.keys(PEOPLE).filter(function (p) { return props_().getProperty('KEY_' + p) === key; });
  return w[0] || null;
}
/* 백업 요청(a가 있음)이 아니면 null → 원래 스크립트가 그대로 처리 */
function post(e) {
  var b; try { b = JSON.parse(e.postData.contents); } catch (x) { return null; }
  if (!b || !b.a) return null;
  if (b.a === 'gcode') return gcode_(b);
  var w = who_(b.key); if (!w) return json_({ ok: false, error: 'KEY' });
  if (b.a === 'info') return json_({ ok: true, who: w, latest: latest_(w), days: list_(w).map(function (r) { return { rev: r.rev, at: r.at, sum: r.sum }; }).reverse() });
  if (b.a === 'get') return get_(w, b);
  if (b.a === 'recs' || b.a === 'recget') return recRead_(w, b);
  if (b.a !== 'put' && b.a !== 'rec') return json_({ ok: false, error: 'ACTION' });
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return json_({ ok: false, error: 'BUSY' });
  try { return b.a === 'put' ? put_(w, b) : recPut_(w, b); } finally { lock.releaseLock(); }
}
/* 관리 앱: 관리자 코드가 맞으면 보호자 코드를 알려 준다(둘 다 이 시트의 숨긴 탭 B1에 있다. 바꾸지는 않는다) */
function gcode_(b) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), at = function (n) { var s = ss.getSheetByName(n); return s ? String(s.getRange(1, 2, 1, 1).getValues()[0][0] || '').trim() : ''; };
  var norm = function (x) { return String(x || '').toUpperCase().replace(/[^0-9A-Z]/g, ''); }, adm = norm(at('관리자')), g = at('보호자');
  if (adm.length < 6 || norm(b.admin) !== adm) return json_({ ok: false, error: 'CODE' });
  return norm(g).length < 6 ? json_({ ok: false, error: 'NONE' }) : json_({ ok: true, code: g });
}
function list_(w) {
  var sh = tab_(T_BACK, H_BACK), n = sh.getLastRow() - 1; if (n < 1) return [];
  return sh.getRange(2, 1, n, FIX).getValues().map(function (r, i) {
    return { row: i + 2, who: String(r[0]), day: String(r[1]), rev: Number(r[2]), at: String(r[3]), dev: String(r[4]), ver: String(r[5]), sum: String(r[6]), n: Number(r[7]) };
  }).filter(function (r) { return r.who === w; }).sort(function (a, b) { return a.rev - b.rev; });
}
function pub_(r) { return r ? { rev: r.rev, at: r.at, dev: r.dev, sum: r.sum } : null; }
function latest_(w) { var l = list_(w); return pub_(l[l.length - 1]); }
function put_(w, b) {
  var memo = String(b.memo || ''), day = String(b.day || ''), n = Number(b.n) || 0;
  if (!/^[SJ]1:/.test(memo) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return json_({ ok: false, error: 'FORMAT' });
  if (memo.length > MAX_MEMO) return json_({ ok: false, error: 'SIZE' });
  var l = list_(w), last = l[l.length - 1] || null, dev = String(b.dev || '').slice(0, 20);
  if (last && !b.force) {
    if (last.dev !== dev && last.rev !== Number(b.base)) return json_({ ok: false, error: 'NEWER', latest: pub_(last) });
    if (n < last.n * 0.5) return json_({ ok: false, error: 'SHRINK', latest: pub_(last) });
  }
  var rev = (last ? last.rev : 0) + 1, sh = tab_(T_BACK, H_BACK), parts = [];
  for (var i = 0; i < memo.length; i += CHUNK) parts.push('~' + memo.slice(i, i + CHUNK));
  /* 새 줄을 먼저 쓰고 나서 예전 줄을 지운다(중간에 끊겨도 기록이 남음) */
  write_(sh, sh.getLastRow() + 1, [w, day, rev, String(b.at || ''), dev, String(b.ver || '').slice(0, 20), String(b.sum || '').slice(0, 200), n].concat(parts));
  SpreadsheetApp.flush();
  prune_(w, rev, day, dev, n, !!b.force);
  if (w === 'kid') log_(b.rows);
  return json_({ ok: true, rev: rev, at: String(b.at || '') });
}
/* 같은 날·같은 기기의 앞 기록은 지우고(기록이 훨씬 많던 줄은 남김), 30일이 지난 것은 기기마다 그 달의 마지막 하나만 */
function prune_(w, rev, day, dev, n, force) {
  var l = list_(w), lim = new Date(day + 'T00:00:00Z').getTime() - KEEP_DAYS * 864e5, monthLast = {};
  l.forEach(function (r) { monthLast[r.day.slice(0, 7) + r.dev] = r.rev; });
  l.filter(function (r) {
    if (r.rev === rev) return false;
    if (r.day === day && r.dev === dev && !force && r.n <= n * 1.5) return true;
    return new Date(r.day + 'T00:00:00Z').getTime() < lim && monthLast[r.day.slice(0, 7) + r.dev] !== r.rev;
  }).sort(function (a, b) { return b.row - a.row; }).forEach(function (r) { tab_(T_BACK, H_BACK).deleteRow(r.row); });
}
function get_(w, b) {
  var l = list_(w), r = b.rev ? l.filter(function (x) { return x.rev === Number(b.rev); })[0] : l[l.length - 1];
  if (!r) return json_({ ok: false, error: 'NONE' });
  var sh = tab_(T_BACK, H_BACK), c = sh.getLastColumn() - FIX;
  var memo = sh.getRange(r.row, FIX + 1, 1, c).getValues()[0].map(String).filter(function (x) { return x.charAt(0) === '~'; }).map(function (x) { return x.slice(1); }).join('');
  return json_({ ok: true, rev: r.rev, at: r.at, sum: r.sum, memo: memo });
}
/* 학생 기록: 날짜+한 것이 같으면 그 줄을 고친다(여러 번 보내도 한 줄) */
function log_(rows) {
  if (!Array.isArray(rows) || !rows.length) return;
  var sh = tab_(T_LOG, H_LOG), n = sh.getLastRow() - 1, at = {}, now = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
  if (n > 0) sh.getRange(2, 1, n, 6).getValues().forEach(function (r, i) { at[r[0] + '|' + r[1]] = { row: i + 2, v: r.map(String).join('|') }; });
  rows.slice(0, 60).forEach(function (r) {
    var v = [r.date, r.what, r.right, r.total, r.min, r.prog].map(function (x) { return x === undefined || x === null ? '' : String(x).slice(0, 80); });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v[0]) || !v[1]) return;
    var o = at[v[0] + '|' + v[1]]; if (o && o.v === v.join('|')) return;
    var row = o ? o.row : sh.getLastRow() + 1; write_(sh, row, v.concat([now])); at[v[0] + '|' + v[1]] = { row: row, v: v.join('|') };
  });
}

/* ===== 녹음 (드라이브의 비공개 폴더) ===== */
function folder_() {
  var id = props_().getProperty('FOLDER'); if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (x) { } }
  var n = DriveApp.createFolder(FOLDER); props_().setProperty('FOLDER', n.getId()); return n;
}
function recName_(w, name) { name = String(name || ''); return /^[a-z0-9][a-z0-9-]{0,40}$/.test(name) ? w + '_' + name : null; }
function recPut_(w, b) {
  var name = recName_(w, b.name), b64 = String(b.b64 || ''); if (!name || !b64 || b64.length > 7e6) return json_({ ok: false, error: 'FORMAT' });
  var f = folder_(), old = f.getFilesByName(name), mime = /^audio\/[\w.+-]+/.exec(String(b.mime || '')), prev = [];
  while (old.hasNext()) { var o = old.next(); if (!o.isTrashed()) prev.push(o); }
  f.createFile(Utilities.newBlob(Utilities.base64Decode(b64), mime ? mime[0] : 'audio/mp4', name));
  prev.forEach(function (x) { x.setTrashed(true); });
  return json_({ ok: true });
}
function recRead_(w, b) {
  var f = folder_();
  if (b.a === 'recs') { var it = f.getFiles(), out = []; while (it.hasNext()) { var x = it.next(), n = x.getName(); if (n.indexOf(w + '_') === 0 && !x.isTrashed()) out.push({ name: n.slice(w.length + 1), size: x.getSize() }); } return json_({ ok: true, list: out }); }
  var name = recName_(w, b.name), q = name && f.getFilesByName(name), hit = null;
  while (q && q.hasNext() && !hit) { var y = q.next(); if (!y.isTrashed()) hit = y; }   /* 드라이브는 휴지통에 있는 예전 녹음도 돌려줄 수 있다 */
  if (!hit) return json_({ ok: false, error: 'NONE' });
  var bl = hit.getBlob(); return json_({ ok: true, mime: bl.getContentType(), b64: Utilities.base64Encode(bl.getBytes()) });
}
return { post: post, setup: setup, renew: renew, status: status };
})();
function engSetup() { ENGB.setup(); }
function engRenew() { ENGB.renew(); }
function engStatus() { ENGB.status(); }
