// Pronunciada in the browser and in Node: scores a recording against the sounds it should contain.
//
//   import { createScorer } from 'pronunciada';
//   const scorer = await createScorer({ lang: 'en' });
//   const result = scorer.score(samples, target);      // Float32Array at 16 kHz, target from the Python package
//   scorer.free();
import createPronunciadaModule from './pronunciada-module.mjs';

export const LANGUAGES = [
  'ar', 'bg', 'ca', 'cs', 'da', 'de', 'el', 'en', 'es', 'fi', 'fil', 'fr', 'he', 'hi', 'hr', 'hu', 'id', 'it',
  'ja', 'ko', 'ms', 'nb', 'nl', 'pl', 'pt', 'ro', 'ru', 'sk', 'sv', 'sw', 'th', 'tr', 'uk', 'vi', 'zh',
];
// Empty since 1.6.0: every language passed its test. Kept so that existing imports go on working.
export const EXPERIMENTAL = [];
export const FILES = 'https://huggingface.co/kimitonatsu/pronunciada/resolve/main/browser/2.1.1/';   // a folder per version: an older package keeps its own
const BROWSER = FILES.replace(/[^/]+\/$/, '');
const EARLIER = 'https://huggingface.co/spaces/kimitonatsu/pronunciada/resolve/main/';   // where the language files up to 2.0.0 are

const CACHE = 'pronunciada-1';
const MODEL = EARLIER + 'models-2/pronunciada.onnx?v=1';   // the same since 2.0.0: a browser that has it does not load it again
const DATA = '2.1.1';        // in the language file's address, so that a kept file of an earlier version is not used

// A file as bytes: from Cache Storage when the browser has it, else downloaded and kept.
async function download(url, onProgress) {
  let cache = null;
  try {
    cache = await caches.open(CACHE);
    const hit = await cache.match(url);
    if (hit) return new Uint8Array(await hit.arrayBuffer());
  } catch (e) {
    cache = null;                                      // Node, private mode: plain download
  }
  const resp = await fetch(url, { mode: 'cors', credentials: 'omit' });
  const type = resp.headers.get('content-type') || '';
  if (!resp.ok || /^text\//i.test(type)) {             // a sign-in page of a public network also answers 200
    throw new Error(`cannot download ${url} (${resp.ok ? type : resp.status})`);
  }
  const total = Number(resp.headers.get('content-length')) || 0;
  const parts = [];
  let got = 0;
  const reader = resp.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    if (onProgress) onProgress({ url, loaded: got, total });
  }
  const out = new Uint8Array(got);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  if (cache && (!total || got === total)) {
    try {
      await cache.put(url, new Response(out.slice()));
    } catch (e) {
      // no room: the file is used without being kept
    }
  }
  return out;
}

// Files that could not be used are dropped, so that the next call downloads them again.
async function forget(urls) {
  try {
    const cache = await caches.open(CACHE);
    for (const u of urls) if (typeof u === 'string') await cache.delete(u);
  } catch (e) {
    // no Cache Storage: nothing was kept
  }
}

// Files of earlier versions are not used any more. An address without a version was given by hand: it stays.
async function prune(files) {
  try {
    const inUse = files.filter((f) => !(f instanceof Uint8Array || f instanceof ArrayBuffer)).map((f) => new URL(f, globalThis.location?.href).href);
    const cache = await caches.open(CACHE);
    for (const r of await cache.keys()) {
      const v = new URL(r.url).searchParams.get('v');
      const old = r.url.startsWith(BROWSER) ? v && v !== DATA : r.url.startsWith(EARLIER + 'models-2/') ? v : r.url.startsWith(EARLIER + 'models/');
      if (old && r.url !== MODEL && !inUse.includes(r.url)) await cache.delete(r);
    }
  } catch (e) {
    // no Cache Storage
  }
}

async function bytes(source, onProgress) {
  if (source instanceof Uint8Array) return source;
  if (source instanceof ArrayBuffer) return new Uint8Array(source);
  return download(String(source), onProgress);
}

let modulePromise = null;
let said = '';                 // the last line the module wrote: the reason when a file cannot be used

// options:
//   lang        one of LANGUAGES (required unless `bundle` is given as bytes)
//   model       URL or bytes of the speech model (default: the project's own, 31 MB)
//   bundle      URL or bytes of the language file (default: FILES + 'pronunciada-<lang>.bin', 4 to 14 MB)
//   onProgress  called with {url, loaded, total} while a file downloads
//   locateFile  where pronunciada-module.wasm is, if your bundler moves it: (name) => url
export async function createScorer(options = {}) {
  const { lang, onProgress, locateFile } = options;
  if (!options.bundle && !LANGUAGES.includes(lang)) {
    throw new Error(`lang must be one of ${LANGUAGES.join(', ')}`);
  }
  if (!modulePromise) {
    modulePromise = createPronunciadaModule({
      printErr: (line) => {
        said = String(line);
        console.error(line);
      },
      ...(locateFile ? { locateFile } : {}),
    });
    modulePromise.catch(() => { modulePromise = null; });
  }
  const files = [options.model || MODEL, options.bundle || `${FILES}pronunciada-${lang}.bin?v=${DATA}`];
  const [Module, model, bundle] = await Promise.all([modulePromise, bytes(files[0], onProgress), bytes(files[1], onProgress)]);
  prune(files);

  const alloc = (n) => {
    const p = Module._malloc(n);
    if (!p) throw new Error('out of memory');
    return p;
  };
  const copyIn = (b) => {
    const p = alloc(b.length);
    Module.HEAPU8.set(b, p);
    return p;
  };
  const pm = copyIn(model);
  const pb = copyIn(bundle);
  let handle;
  said = '';
  try {
    handle = Module._PronunciadaWasmCreateFromBuffers(pm, model.length, pb, bundle.length, 1);
  } finally {
    Module._free(pm);
    Module._free(pb);
  }
  if (!handle) {
    await forget(files);
    throw new Error(`could not load the model and the language file${said ? ': ' + said.replace(/^pronunciada: /, '') : ''}`);
  }
  const language = Module.UTF8ToString(Module._PronunciadaWasmLanguage(handle));
  if (lang && language !== lang) {
    Module._PronunciadaWasmDestroy(handle);
    throw new Error(`the language file is for "${language}", not "${lang}"`);
  }
  let freed = false;

  return {
    language,

    // samples: Float32Array, mono, 16 kHz, in [-1, 1].
    // target: what `pronunciada.core.phones_for(text, lang)` returns in Python (object or JSON text).
    // strictness: 0 to 1, as in the Python package (default 0.5).
    // Returns {prob, words: [{text, prob, start, end, phones: [...]}], ...}. Throws on a bad target.
    score(samples, target, strictness = 0.5) {
      if (freed) throw new Error('this scorer was freed');
      if (!(samples instanceof Float32Array)) throw new TypeError('samples must be a Float32Array');
      if (typeof strictness !== 'number' || Number.isNaN(strictness)) throw new TypeError('strictness must be a number from 0 to 1');
      if (!target) throw new TypeError('target is missing: it is what pronunciada.core.phones_for returns in Python');
      const text = typeof target === 'string' ? target : JSON.stringify(target);
      const n = Module.lengthBytesUTF8(text) + 1;
      const pt = alloc(n);
      Module.stringToUTF8(text, pt, n);
      let ps = 0;
      try {
        ps = alloc(Math.max(samples.length, 1) * 4);
        Module.HEAPF32.set(samples, ps / 4);
        const out = Module._PronunciadaWasmScore(handle, ps, samples.length, 16000, pt, strictness);
        const json = Module.UTF8ToString(out);
        Module._free(out);
        const result = JSON.parse(json);
        if (result.error) throw new Error(result.error);
        delete result.nativeness;                      // not part of the public result
        return result;
      } finally {
        if (ps) Module._free(ps);
        Module._free(pt);
      }
    },

    free() {
      if (!freed) Module._PronunciadaWasmDestroy(handle);
      freed = true;
    },
  };
}

// Mono Float32Array at 16 kHz from an AudioBuffer (browser), for score().
export async function to16k(audioBuffer) {
  let audio = audioBuffer;
  if (audio.sampleRate !== 16000) {
    const ctx = new OfflineAudioContext(audio.numberOfChannels, Math.max(Math.ceil(audio.duration * 16000), 1), 16000);
    const src = ctx.createBufferSource();
    src.buffer = audio;
    src.connect(ctx.destination);
    src.start();
    audio = await ctx.startRendering();
  }
  // the mean of the channels, or the loudest one where they cancel out (a microphone wired upside down)
  const chans = Array.from({ length: audio.numberOfChannels }, (_, c) => audio.getChannelData(c));
  if (chans.length === 1) return chans[0].slice();
  const mean = new Float32Array(chans[0].length);
  for (const c of chans) for (let i = 0; i < c.length; i += 1) mean[i] += c[i] / chans.length;
  // a constant offset is not sound
  const power = (x) => {
    let sum = 0;
    let squares = 0;
    for (const v of x) {
      sum += v;
      squares += v * v;
    }
    return squares - (sum * sum) / Math.max(x.length, 1);
  };
  const own = chans.map(power);
  const top = Math.max(...own);
  return power(mean) < (0.1 * top) / Math.max(1, chans.length / 2) ** 2 ? chans[own.indexOf(top)].slice() : mean;
}
