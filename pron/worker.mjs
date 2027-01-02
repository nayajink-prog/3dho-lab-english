/* 발음 채점 일꾼: 큰 파일 3개를 한 번 받아 폰에 두고(캐시 pron-2.1.1), 녹음 소리를 이 안에서 채점한다. 소리는 밖으로 보내지 않는다 */
import { createScorer } from './2.1.1/index.mjs';
const DIR = new URL('./2.1.1/', import.meta.url).href, CACHE = 'pron-2.1.1';
const BIG = [['pronunciada-module.wasm', 13341327], ['pronunciada.onnx', 30807363], ['en.bin', 14218520]], ALL = BIG.reduce((n, f) => n + f[1], 0);
let scorer = null;
async function load() {
  const got = BIG.map(() => 0); let last = -1, c = null; try { c = await caches.open(CACHE); } catch (e) { }
  const tell = () => { const p = Math.floor(got.reduce((a, b) => a + b, 0) / ALL * 100); if (p !== last) { last = p; postMessage({ t: 'load', p }); } };
  const files = await Promise.all(BIG.map(async ([name, size], i) => {
    const url = DIR + name;
    try { const hit = c && await c.match(url); if (hit) { const b = new Uint8Array(await hit.arrayBuffer()); if (b.length === size) { got[i] = size; tell(); return b; } } } catch (e) { }
    const r = await fetch(url); if (!r.ok) throw new Error('받기 실패 ' + r.status);
    const out = new Uint8Array(size), rd = r.body.getReader(); let at = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; if (at + value.length > size) throw new Error('파일 크기 다름'); out.set(value, at); at += value.length; got[i] = at; tell(); }
    if (at !== size) throw new Error('받다가 끊김');
    try { if (c) await c.put(url, new Response(out.slice(), { headers: { 'content-type': 'application/octet-stream' } })); } catch (e) { }   /* 자리가 없으면 저장하지 않고 씀 */
    return out;
  }));
  postMessage({ t: 'ready1' });
  const w = URL.createObjectURL(new Blob([files[0]], { type: 'application/wasm' }));
  try { scorer = await createScorer({ lang: 'en', model: files[1], bundle: files[2], locateFile: n => /\.wasm$/.test(n) ? w : DIR + n }); } finally { URL.revokeObjectURL(w); }
}
onmessage = async e => {
  const m = e.data;
  try {
    if (m.t === 'init') { await load(); postMessage({ t: 'ready' }); }
    else if (m.t === 'score') postMessage({ t: 'result', id: m.id, r: scorer.score(m.a, m.target) });
  } catch (x) { postMessage({ t: 'error', id: m.id, m: String(x && x.message || x) }); }
};
