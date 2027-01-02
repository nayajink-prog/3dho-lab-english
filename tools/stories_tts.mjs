// 이야기 듣기 음성 만들기 Rev1.1 (2027-01-02: 예상 금액·상한을 먼저, 2027년 단가)
// 쓰는 법 (저장소 루트에서, 클라우드: 키는 프록시가 붙임 → 가짜 키로 실행)
//   NODE_USE_ENV_PROXY=1 node tools/stories_tts.mjs submit s01 s02 s03              # 예상 금액만 보여 줌(돈 안 듦)
//   NODE_USE_ENV_PROXY=1 node tools/stories_tts.mjs submit s01 s02 s03 --max=2000   # 승인받은 상한(원) 안이면 Batch로 맡김 → stories/_tts/job.json
//   NODE_USE_ENV_PROXY=1 node tools/stories_tts.mjs fetch                # 끝날 때까지 1분마다 확인, 받은 소리를 stories/_parts/에 mp3로 저장
//   node tools/stories_tts.mjs build s01 s02 s03                         # 조각 → preview-ko.mp3·easy.mp3·normal.mp3, index.json audio·drill 갱신
// 이상한 조각만 다시: stories/_parts/src.json에서 그 줄을 지우고 submit. 받은 뒤에는 바로 커밋한다
// 원칙 (gemini-tts 스킬): 문단 1개 = 요청 1개(Batch), 받은 소리는 지우지 않는다, 스타일 지시문 없음, Kira.
// 한 편 구성: 이야기 문단(사이 0.4초) → 1.5초 → 핵심 문장 3개 × (0.85배속, 4초 쉼) × 2번
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const VER = 'Rev1.1', MODEL = 'gemini-3.8-flash-tts', VOICE = 'Kira';
const API = 'https://generativelanguage.googleapis.com/v1beta/';
const H = { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY || 'proxy-injects' };
const JOBF = 'stories/_tts/job.json', PARTS = 'stories/_parts';
const args = process.argv.slice(2), MAX = Number((args.find(a => a.startsWith('--max=')) || '').slice(6)) || 0, [cmd, ...ids] = args.filter(a => !a.startsWith('--'));
// 단가: 2027-01-01부터 Batch 출력 100만 토큰당 $9 (https://ai.google.dev/gemini-api/docs/pricing, 2027-01-02 확인). 환율은 넉넉히 1,500원, 부가세 10%
const USD_M = 9, EN = 14.8, KO = 6.7, TOK = 24.5, won = tok => Math.ceil(tok / 1e6 * USD_M * 1500 * 1.1);
const guess = s => s.length / (/[가-힣]/.test(s) ? KO : EN) * TOK;   // 글자 수 → 소리 길이 → 토큰 (s01~s03 실측)
const sh = (bin, args) => execFileSync(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const dur = f => parseFloat(sh('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]));
const SRCF = PARTS + '/src.json', src = () => existsSync(SRCF) ? JSON.parse(readFileSync(SRCF, 'utf8')) : {};   // 조각마다 어떤 글로 만들었는지. 글이 바뀐 조각만 다시 만든다
const text = id => JSON.parse(readFileSync(`stories/${id}/text.json`, 'utf8'));

function items(id) {
  const t = text(id), out = [{ k: `${id}/preview`, s: t.preview }];
  t.easy.forEach((s, i) => out.push({ k: `${id}/easy-${i}`, s }));
  t.normal.forEach((s, i) => out.push({ k: `${id}/normal-${i}`, s }));
  t.keys.forEach((s, i) => out.push({ k: `${id}/key-${i}`, s }));
  return out;
}

async function submit() {
  if (existsSync(JOBF) && !JSON.parse(readFileSync(JOBF, 'utf8')).done) throw new Error('받지 않은 job이 있음 → fetch 먼저');
  const made = src(), list = ids.flatMap(items).filter(x => !existsSync(`${PARTS}/${x.k}.mp3`) || made[x.k] !== x.s);
  if (!list.length) return console.log('만들 조각 없음');
  const est = won(list.reduce((a, x) => a + guess(x.s), 0) * 1.1);   // 다시 만들기 10% 여유
  console.log(`새로 만들 조각 ${list.length}개 · 예상 약 ${est.toLocaleString()}원 (부가세·여유 포함)`);
  if (!MAX) return console.log('아직 맡기지 않음. 금액을 승인받은 뒤 --max=원 을 붙여 다시 실행');
  if (est > MAX) return console.log(`상한 ${MAX.toLocaleString()}원을 넘어 맡기지 않음`);
  const req = s => ({ contents: [{ parts: [{ text: s }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } } } });
  const r = await fetch(`${API}models/${MODEL}:batchGenerateContent`, { method: 'POST', headers: H,
    body: JSON.stringify({ batch: { display_name: `stories-${Date.now()}`, input_config: { requests: { requests: list.map(x => ({ request: req(x.s), metadata: { key: x.k } })) } } } }) });
  const d = await r.json();
  if (!r.ok) throw new Error(`맡기기 실패 ${r.status}: ${JSON.stringify(d).slice(0, 300)}`);
  mkdirSync('stories/_tts', { recursive: true });
  writeFileSync(JOBF, JSON.stringify({ name: d.name, at: new Date().toISOString(), keys: list.map(x => x.k), texts: Object.fromEntries(list.map(x => [x.k, x.s])), done: false }, null, 1));
  console.log(`맡김 ${d.name} · 조각 ${list.length}개 · 글자 ${list.reduce((a, x) => a + x.s.length, 0)}`);
}

async function fetchJob() {
  const job = JSON.parse(readFileSync(JOBF, 'utf8'));
  for (let i = 0; i < 600; i++) {
    const r = await fetch(`${API}${job.name}`, { headers: H }); const d = await r.json();
    const st = d.metadata?.state || d.state || '';
    if (!r.ok) { console.log('조회 실패', r.status, JSON.stringify(d).slice(0, 200)); if (r.status === 403) return; }
    else if (/SUCCEEDED/.test(st)) {
      let tok = 0, n = 0; const miss = [], made = src();
      for (const x of d.response?.inlinedResponses?.inlinedResponses || []) {
        const k = x.metadata?.key, p = x.response?.candidates?.[0]?.content?.parts?.find(y => y.inlineData);
        tok += x.response?.usageMetadata?.candidatesTokenCount || 0;
        if (!k || !p) { miss.push(k || '?'); continue; }
        const f = `${PARTS}/${k}`; mkdirSync(f.slice(0, f.lastIndexOf('/')), { recursive: true });
        writeFileSync(f + '.pcm', Buffer.from(p.inlineData.data, 'base64'));
        if (existsSync(f + '.mp3')) renameSync(f + '.mp3', f + `.old-${Date.now()}.mp3`);   // 돈 낸 소리는 지우지 않는다
        sh('ffmpeg', ['-y', '-v', 'error', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', f + '.pcm', '-ar', '24000', '-ac', '1', '-b:a', '64k', f + '.mp3']);
        unlinkSync(f + '.pcm'); n++; if (job.texts?.[k]) made[k] = job.texts[k];
      }
      writeFileSync(SRCF, JSON.stringify(made, null, 1)); job.done = true; job.got = n; job.miss = miss; job.outTokens = tok; job.usd = +(tok / 1e6 * USD_M).toFixed(4);
      writeFileSync(JOBF, JSON.stringify(job, null, 1));
      return console.log(`받음 ${n}/${job.keys.length} · 빠짐 ${miss.length} · 출력 토큰 ${tok} · 약 ${won(tok).toLocaleString()}원 (Batch $${USD_M}/100만, 부가세 포함)`);
    } else if (/FAILED|CANCELLED|EXPIRED/.test(st)) { job.done = true; job.state = st; writeFileSync(JOBF, JSON.stringify(job, null, 1)); return console.log('job 끝남(실패)', st); }
    else if (i % 5 === 0) console.log(new Date().toISOString().slice(11, 19), st);
    await new Promise(s => setTimeout(s, 60000));
  }
}

function build() {
  const idx = JSON.parse(readFileSync('stories/index.json', 'utf8')), tmp = '/tmp/stories_build'; mkdirSync(tmp, { recursive: true });
  const sil = s => { const f = `${tmp}/sil${s}.wav`; if (!existsSync(f)) sh('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `anullsrc=r=24000:cl=mono`, '-t', String(s), f]); return f; };
  const wav = (src, tempo) => { const f = `${tmp}/${src.replace(/\W/g, '_')}${tempo ? '_s' : ''}.wav`; sh('ffmpeg', ['-y', '-v', 'error', '-i', src, ...(tempo ? ['-af', `atempo=${tempo}`] : []), '-ar', '24000', '-ac', '1', f]); return f; };
  const cat = (files, out) => { const l = `${tmp}/list.txt`; writeFileSync(l, files.map(f => `file '${f}'`).join('\n'));
    sh('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', l, '-af', 'loudnorm=I=-19:TP=-1.5:LRA=11', '-ar', '24000', '-ac', '1', '-b:a', '64k', out]); };
  for (const id of ids) {
    const t = text(id), m = idx.find(x => x.id === id), P = k => `${PARTS}/${id}/${k}.mp3`, audio = [], drill = {};
    if (existsSync(P('preview'))) { cat([wav(P('preview'))], `stories/${id}/preview-ko.mp3`); audio.push('preview'); }
    const keys = t.keys.map((_, i) => P(`key-${i}`));
    for (const lv of ['easy', 'normal']) {
      const parts = t[lv].map((_, i) => P(`${lv}-${i}`));
      if (!parts.every(existsSync)) { console.log(`${id} ${lv}: 조각 빠짐 → 건너뜀`); continue; }
      const story = parts.flatMap((p, i) => i ? [sil(0.4), wav(p)] : [wav(p)]);
      const storySec = story.reduce((a, f) => a + dur(f), 0);
      const dr = keys.every(existsSync) ? [sil(1.5), ...[0, 1].flatMap(() => keys.flatMap(k => [wav(k, 0.85), sil(4)]))] : [];
      cat([...story, ...dr], `stories/${id}/${lv}.mp3`);
      audio.push(lv); if (dr.length) drill[lv] = Math.round(storySec + 1.2);
      const words = t[lv].join(' ').split(/\s+/).length;
      console.log(`${id} ${lv}: 이야기 ${storySec.toFixed(0)}초 (${(words / storySec * 60).toFixed(0)}단어/분) · 전체 ${dur(`stories/${id}/${lv}.mp3`).toFixed(0)}초`);
    }
    m.audio = audio; m.drill = drill;
  }
  writeFileSync('stories/index.json', JSON.stringify(idx, null, 1) + '\n');
}

console.log(`stories_tts ${VER}`);
if (cmd === 'submit') await submit(); else if (cmd === 'fetch') await fetchJob(); else if (cmd === 'build') build();
else console.log('submit <id..> [--max=원] | fetch | build <id..>');
