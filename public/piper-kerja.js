// Ki-Tirta: pekerja suara Piper. Berjalan di Web Worker pada peramban staf, sehingga halaman tetap lancar.
// Masukan: urutan siaran [{suara, teks, jeda}], pilihan suara, laju. Keluaran: MP3 mono.
// Model diunduh sekali dari Hugging Face (rhasspy/piper-voices) lalu disimpan di Cache Storage peramban.
import * as ort from './vendor/ort/ort.wasm.min.mjs';
import { createPiperPhonemize } from './vendor/piper/piper_phonemize.mjs';
import { Mp3Encoder } from './vendor/lame/lamejs.mjs';

const HF = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/';
const DASAR = new URL('./vendor/', import.meta.url).href;
const CACHE = 'kt-piper-v1';
ort.env.wasm.wasmPaths = DASAR + 'ort/';
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;

const sesi = new Map(); // id suara -> { s, cfg }
const kabar = (x) => postMessage({ jenis: 'kabar', ...x });

function jalur(id) {
  const m = /^en_US-([a-z_]+)-(x_low|low|medium|high)$/.exec(id);
  if (!m) throw new Error('Nama suara tidak dikenal: ' + id);
  return `${HF}${m[1]}/${m[2]}/${id}.onnx`;
}

async function ambil(url, ket) {
  const c = await caches.open(CACHE);
  const ada = await c.match(url);
  if (ada) return ada.arrayBuffer();
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Unduh ${ket} gagal (${r.status}).`);
  const total = +(r.headers.get('content-length') || 0), baca = r.body.getReader(), potong = [];
  let n = 0, lalu = 0;
  for (;;) {
    const { done, value } = await baca.read(); if (done) break;
    potong.push(value); n += value.length;
    if (total && performance.now() - lalu > 250) { lalu = performance.now(); kabar({ tahap: 'unduh', ket, n, total }); }
  }
  const b = new Blob(potong);
  try { await c.put(url, new Response(b)); } catch { /* ruang penuh: tetap dipakai sekali */ }
  return b.arrayBuffer();
}

async function suara(id) {
  if (sesi.has(id)) return sesi.get(id);
  const url = jalur(id);
  const cfg = JSON.parse(new TextDecoder().decode(await ambil(url + '.json', id + ' (pengaturan)')));
  const model = await ambil(url, id);
  kabar({ tahap: 'muat', ket: id });
  const s = await ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
  const x = { s, cfg }; sesi.set(id, x); return x;
}

// fonem lewat espeak-ng (wasm). Satu modul per baris karena program ini selesai setelah satu kali jalan.
let bekal = null; // berkas wasm dan data espeak-ng dimuat sekali ke memori
const muatBekal = () => bekal ||= Promise.all(['piper_phonemize.wasm', 'piper_phonemize.data'].map(f => fetch(DASAR + 'piper/' + f).then(r => { if (!r.ok) throw new Error('Berkas fonem gagal dimuat.'); return r.arrayBuffer(); })));
async function fonem(teks, bahasa) {
  const [wasm, data] = await muatBekal();
  return new Promise((ok, no) => {
    let selesai = false;
    createPiperPhonemize({
      wasmBinary: wasm,
      getPreloadedPackage: () => data.slice(0),
      print: d => { if (!selesai) { selesai = true; try { ok(JSON.parse(d).phoneme_ids); } catch (e) { no(e); } } },
      printErr: m => { if (!selesai && /error/i.test(m)) { selesai = true; no(new Error(m)); } },
      locateFile: f => DASAR + 'piper/' + (f.endsWith('.wasm') ? 'piper_phonemize.wasm' : f.endsWith('.data') ? 'piper_phonemize.data' : f),
    }).then(m => m.callMain(['-l', bahasa, '--input', JSON.stringify([{ text: teks }]), '--espeak_data', '/espeak-ng-data'])).catch(no);
  });
}

async function ucap(id, teks, laju) {
  const { s, cfg } = await suara(id), ids = await fonem(teks, cfg.espeak.voice);
  const inf = cfg.inference || {};
  const masuk = {
    input: new ort.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, ids.length]),
    input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(ids.length)]), [1]),
    scales: new ort.Tensor('float32', Float32Array.from([inf.noise_scale ?? 0.667, (inf.length_scale ?? 1) / laju, inf.noise_w ?? 0.8]), [3]),
  };
  if (cfg.num_speakers > 1) masuk.sid = new ort.Tensor('int64', BigInt64Array.from([0n]), [1]);
  const { output } = await s.run(masuk);
  return { pcm: output.data, sr: cfg.audio.sample_rate };
}

// pecah giliran panjang per kalimat agar intonasi wajar dan memori kecil
const kalimat = t => (String(t).match(/[^.!?]+[.!?]*["')\]]*\s*/g) || [t]).map(x => x.trim()).filter(Boolean)
  .reduce((a, x) => { if (a.length && (a.at(-1) + ' ' + x).length < 220) a[a.length - 1] += ' ' + x; else a.push(x); return a; }, []);

function ulangSampel(pcm, dari, ke) {
  if (dari === ke) return pcm;
  const r = dari / ke, n = Math.floor(pcm.length / r), o = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = i * r, j = Math.floor(p), f = p - j; o[i] = pcm[j] * (1 - f) + (pcm[j + 1] ?? pcm[j]) * f; }
  return o;
}

function keMp3(pcm, sr) {
  const enc = new Mp3Encoder(1, sr, 64), blok = 1152, keluar = [];
  const i16 = new Int16Array(pcm.length);
  let puncak = 0; for (let i = 0; i < pcm.length; i++) puncak = Math.max(puncak, Math.abs(pcm[i]));
  const g = puncak > 0 ? Math.min(3, 0.89 / puncak) : 1; // normalisasi ke ±1 dB
  for (let i = 0; i < pcm.length; i++) i16[i] = Math.max(-32768, Math.min(32767, pcm[i] * g * 32767));
  for (let i = 0; i < i16.length; i += blok) { const b = enc.encodeBuffer(i16.subarray(i, i + blok)); if (b.length) keluar.push(new Uint8Array(b)); }
  const akhir = enc.flush(); if (akhir.length) keluar.push(new Uint8Array(akhir));
  return new Blob(keluar, { type: 'audio/mpeg' });
}

async function buat({ urutan, pilih, laju = 0.92 }) {
  const SR = 22050, bagian = [];
  const ids = [...new Set(urutan.map(x => pilih[x.suara] || pilih.pria))];
  for (const id of ids) await suara(id);
  const kerja = urutan.flatMap(x => kalimat(x.teks).map((t, i, a) => ({ id: pilih[x.suara] || pilih.pria, t, jeda: i === a.length - 1 ? x.jeda : 260 })));
  let k = 0;
  for (const x of kerja) {
    kabar({ tahap: 'ucap', n: ++k, total: kerja.length });
    const { pcm, sr } = await ucap(x.id, x.t, laju);
    bagian.push(ulangSampel(pcm, sr, SR), new Float32Array(Math.round(SR * x.jeda / 1000)));
  }
  const n = bagian.reduce((a, b) => a + b.length, 0), semua = new Float32Array(n + Math.round(SR * 0.3));
  let o = Math.round(SR * 0.3); for (const b of bagian) { semua.set(b, o); o += b.length; }
  kabar({ tahap: 'sandi' });
  return { mp3: await keMp3(semua, SR).arrayBuffer(), detik: semua.length / SR };
}

onmessage = async ({ data: m }) => {
  try {
    if (m.jenis === 'siapkan') { for (const id of m.ids) await suara(id); postMessage({ jenis: 'selesai', id: m.id }); return; }
    if (m.jenis === 'buat') { const r = await buat(m); postMessage({ jenis: 'selesai', id: m.id, ...r }, [r.mp3]); return; }
  } catch (e) { postMessage({ jenis: 'galat', id: m.id, pesan: e.message || String(e) }); }
};
