// Naskah -> audio. Penulis cukup menulis "Man: ..." dan "Woman: ..." per baris.
// Mesin: Google Text-to-Speech (online) atau suara Windows (komputer lokal, tanpa internet).
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

const PRIA = /^(m|man|male|men|boy|mr\.?|sir|pria|laki-laki|bapak)\b/i;
const WANITA = /^(w|woman|women|female|f|girl|lady|mrs\.?|ms\.?|miss|wanita|perempuan|ibu)\b/i;
const NARATOR = /^(n|narrator|narator|announcer|speaker)\b/i;

// Mengurai naskah menjadi giliran bicara; nama lain (mis. "Professor Hadi") diberi suara berselang-seling
export function urai(naskah) {
  const g = [], suaraNama = new Map();
  for (const mentah of String(naskah || '').split(/\r?\n/)) {
    const b = mentah.trim(); if (!b) continue;
    const m = b.match(/^([A-Za-z][A-Za-z .'-]{0,30}?)\s*:\s*(.+)$/);
    if (m) g.push({ siapa: m[1].trim(), teks: m[2].trim() });
    else if (g.length) g.at(-1).teks += ' ' + b;
    else g.push({ siapa: 'Narrator', teks: b });
  }
  let lalu = null;
  for (const x of g) {
    let p = NARATOR.test(x.siapa) ? 'narator' : WANITA.test(x.siapa) ? 'wanita' : PRIA.test(x.siapa) ? 'pria' : suaraNama.get(x.siapa.toLowerCase());
    if (!p) { p = lalu === 'pria' ? 'wanita' : 'pria'; suaraNama.set(x.siapa.toLowerCase(), p); }
    x.suara = p; lalu = p;
  }
  return g;
}

// Pemeriksaan bentuk menurut part ITP; dikembalikan sebagai saran, bukan penolakan
export function periksaNaskah(part, g) {
  const s = [], orang = new Set(g.filter(x => x.suara !== 'narator').map(x => x.suara));
  if (!g.length) return ['Naskah kosong. Tulis satu giliran per baris, misalnya "Man: ...".'];
  if (part === 'A' && g.length !== 2) s.push(`Listening A biasanya dua giliran (pria lalu wanita, atau sebaliknya). Naskah ini ${g.length} giliran; lebih cocok untuk Listening B.`);
  if (part === 'B' && g.length < 5) s.push('Listening B adalah percakapan panjang, biasanya 6 giliran atau lebih.');
  if (part === 'C' && orang.size > 1) s.push('Listening C adalah ceramah satu pembicara.');
  if (g.some(x => x.teks.length > 900)) s.push('Ada giliran yang sangat panjang; pecah menjadi beberapa baris agar jeda terdengar wajar.');
  return s;
}

// Piper: gratis, berjalan di peramban staf. Hanya suara berlisensi domain publik atau CC0.
export const PIPER = { pria: ['en_US-joe-medium', 'en_US-john-medium', 'en_US-norman-medium', 'en_US-bryce-medium'], wanita: ['en_US-kristin-medium', 'en_US-ljspeech-medium', 'en_US-kathleen-low'] };
export const GOOGLE_AWAL = { pria: 'en-US-Neural2-D', wanita: 'en-US-Neural2-F', narator: 'en-US-Neural2-J' };
export const SUARA_AWAL = { mesin: 'piper', pria: 'en_US-joe-medium', wanita: 'en_US-kristin-medium', narator: 'en_US-norman-medium', laju: 0.92 };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Urutan siaran: percakapan, jeda, lalu narator membacakan tiap pertanyaan seperti ITP
export function siaran(naskah, soal) {
  const g = urai(naskah), out = g.map(x => ({ suara: x.suara, teks: x.teks, jeda: 650 }));
  if (out.length) out.at(-1).jeda = 1200;
  soal.forEach((q, i) => out.push({ suara: 'narator', teks: (soal.length > 1 ? `Question ${i + 1}. ` : '') + String(q).replace(/\s+/g, ' ').trim(), jeda: 2500 }));
  return out;
}

export async function buatAudio({ naskah, soal = [], mesin, g, suara = SUARA_AWAL }) {
  const urut = siaran(naskah, soal); if (!urut.length) throw new Error('Naskah kosong.');
  const karakter = urut.reduce((a, x) => a + x.teks.length, 0);
  if (mesin === 'google') {
    // paralel dengan batas enam permintaan sekaligus; urutan tetap
    const hasil = new Array(urut.length); let i = 0;
    await Promise.all(Array.from({ length: Math.min(6, urut.length) }, async () => { while (i < urut.length) { const j = i++, x = urut[j]; hasil[j] = await g.ucap(`<speak>${esc(x.teks)}<break time="${x.jeda}ms"/></speak>`, suara[x.suara] || SUARA_AWAL[x.suara], suara.laju || .92); } }));
    return { data: Buffer.concat(hasil), mime: 'audio/mpeg', ext: 'mp3', mesin: `Google TTS (${suara.pria}, ${suara.wanita})`, karakter };
  }
  if (mesin === 'windows') {
    const v = { pria: 'Microsoft David Desktop', wanita: 'Microsoft Zira Desktop', narator: 'Microsoft David Desktop' };
    const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US"><prosody rate="-8%">${urut.map(x => `<voice name="${v[x.suara]}">${esc(x.teks)}</voice><break time="${x.jeda}ms"/>`).join('')}</prosody></speak>`;
    const t = path.join(os.tmpdir(), 'kt-' + randomBytes(6).toString('hex')), fx = t + '.ssml', fw = t + '.wav';
    fs.writeFileSync(fx, ssml);
    try {
      await new Promise((ok, no) => execFile('powershell', ['-NoProfile', '-Command', `Add-Type -AssemblyName System.Speech; $s=New-Object System.Speech.Synthesis.SpeechSynthesizer; $f=New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000,'Sixteen','Mono'); $s.SetOutputToWaveFile('${fw}',$f); $s.SpeakSsml([IO.File]::ReadAllText('${fx}')); $s.Dispose()`], { timeout: 60000 }, e => e ? no(e) : ok()));
      return { data: fs.readFileSync(fw), mime: 'audio/wav', ext: 'wav', mesin: 'Suara Windows (David, Zira)', karakter };
    } finally { fs.rmSync(fx, { force: true }); fs.rmSync(fw, { force: true }); }
  }
  throw new Error('Mesin suara belum diatur. Online: isi GOOGLE_SA_JSON. Lokal: jalankan di Windows.');
}
export const mesinTersedia = g => g ? 'google' : process.platform === 'win32' ? 'windows' : null;
