// Uji beban DARING: N peserta serentak mengerjakan formulir penuh 140 soal di server sungguhan (Vercel + Turso).
// Dijalankan oleh pengelola sendiri; kode akses super admin dibaca dari variabel lingkungan dan tidak pernah dicetak.
//   PowerShell:  $env:KT_KODE = Read-Host -AsSecureString | ...   (atau ketik langsung)
//   node uji/beban-online.mjs [jumlah=150]
// Variabel: KT_URL (bawaan https://kitirta.poltek-petrokimia.ac.id), KT_AKUN (bawaan sa1), KT_KODE (wajib), KT_SIMPAN=1 untuk tidak membersihkan.
// Yang dibuat: peserta UJI-001..UJI-N dan sesi "[UJI BEBAN] ..." (penempatan, tanpa pengawas). Semuanya dihapus di akhir.
import { createDecipheriv } from 'node:crypto';

const N = +process.argv[2] || 150;
const URL0 = (process.env.KT_URL || 'https://kitirta.poltek-petrokimia.ac.id').replace(/\/$/, '');
// KT_PIKIR = detik berpikir rata-rata per soal (bawaan 0,9 = beban padat ~70 permintaan/detik; 10 = mendekati ujian nyata)
const PIKIR = Math.max(0.2, +(process.env.KT_PIKIR || 0.9)) * 1000;
const AKUN = process.env.KT_AKUN || 'sa1', KODE = process.env.KT_KODE;
if (!KODE) { console.error('Isi dulu kode akses super admin di variabel KT_KODE.'); process.exit(2); }

const ukur = {}, galat = {};
const jeda = ms => new Promise(r => setTimeout(r, ms));
async function minta(nama, m, p, b, t, d, biner) {
  for (let c = 0; ; c++) {
    const t0 = performance.now(); let r;
    try { r = await fetch(URL0 + p, { method: m, headers: { authorization: 'Bearer ' + (t || ''), 'x-perangkat': d || '', ...(m === 'POST' ? { 'content-type': 'application/json' } : {}) }, body: m === 'POST' ? JSON.stringify(b || {}) : undefined, signal: AbortSignal.timeout(60000) }); }
    catch (e) { galat[nama + ' jaringan'] = (galat[nama + ' jaringan'] || 0) + 1; if (c < 3) { await jeda(500 * (c + 1)); continue; } throw new Error(`${nama} jaringan: ${e.message}`); }
    (ukur[nama] ||= []).push(performance.now() - t0);
    if (!r.ok) {
      galat[nama + ' ' + r.status] = (galat[nama + ' ' + r.status] || 0) + 1; const x = await r.json().catch(() => ({}));
      if ((r.status >= 500 || r.status === 429) && c < 3) { await jeda(800 * (c + 1)); continue; } // coba ulang seperti peramban
      throw new Error(`${nama} ${r.status} ${x.galat || ''}`);
    }
    return biner ? Buffer.from(await r.arrayBuffer()) : r.json();
  }
}

console.log(`Uji beban daring ke ${URL0} dengan ${N} peserta.`);
const pw = (await minta('masuk', 'POST', '/api/masuk', { akun: AKUN, kode: KODE })).token;

// 1. peserta uji dan kodenya (kode tidak dicetak)
const nimUji = i => 'UJI-' + String(i + 1).padStart(3, '0');
await minta('impor', 'POST', '/api/staf/peserta', { csv: Array.from({ length: N }, (_, i) => `${nimUji(i)},Peserta Uji ${i + 1},${['Teknologi Proses', 'Teknologi Mesin', 'Teknologi Instrumentasi'][i % 3]}`).join('\n') }, pw);
const D = await minta('ringkas', 'GET', '/api/staf/ringkas', null, pw);
const kode = new Map(D.peserta.filter(p => p.nim.startsWith('UJI-')).map(p => [p.nim, p.kode]));
if (kode.size < N) throw new Error('Peserta uji tidak lengkap terimpor.');
const skema = D.skema.find(k => k.status === 'disahkan') || D.skema[0];

// 2. sesi penempatan tanpa pengawas, maju mandiri
const kini = Date.now();
const se = await minta('sesi', 'POST', '/api/staf/sesi', { nama: '[UJI BEBAN] ' + N + ' peserta ' + new Date().toISOString().slice(0, 16), tujuan: 'penempatan', skema: skema.id, perangkat: ['komputer', 'laptop', 'hp'], mulai: kini - 60e3, tutup: kini + 125 * 60e3 }, pw);
console.log(`Sesi uji dibuat (${se.kode}). Peserta datang bertahap selama 30 detik...`);

let hidup = true;
const pantau = (async () => { while (hidup) { await minta('pantau', 'GET', '/api/staf/pantau?id=' + se.id, null, pw).catch(() => {}); await jeda(8000); } })();

// 3. peserta: masuk, unduh audio tersegel, kerjakan 140 soal satu per satu, maju per bagian
const hasil = { selesai: 0, audioUtuh: 0, audioTotal: 0, jawab: 0 };
async function peserta(i) {
  const nim = nimUji(i);
  await jeda(Math.random() * 30000);
  const t = (await minta('masuk', 'POST', '/api/masuk', { nim, kode: kode.get(nim) })).token;
  await minta('saya', 'GET', '/api/saya', null, t);
  let k = await minta('mulai', 'POST', '/api/ujian/mulai', { kode: se.kode, perangkat: ['komputer', 'laptop', 'hp'][i % 3] }, t); const d = k.lanjut;
  const seg = {}; for (const sid of k.unduh || []) { seg[sid] = await minta('paket', 'GET', `/api/ujian/paket?id=${k.id}&set=${sid}`, null, t, d, true); hasil.audioTotal++; }
  for (let f = 0; f < 3; f++) {
    k = await minta('keadaan', 'POST', '/api/ujian/keadaan', { id: k.id }, t, d);
    if (!k.blok) throw new Error('blok tidak terbuka: ' + JSON.stringify(k).slice(0, 120));
    for (const s of k.blok.sets) {
      if (s.audio && seg[s.id]) {
        const r = await minta('putar', 'POST', '/api/ujian/putar', { id: k.id, set: s.id }, t, d), b = seg[s.id];
        try { const c = createDecipheriv('aes-256-gcm', Buffer.from(r.kunci, 'base64'), b.subarray(0, 12)); c.setAuthTag(b.subarray(-16)); c.update(b.subarray(12, -16)); c.final(); hasil.audioUtuh++; } catch {}
      }
      for (const x of s.butir) {
        await minta('jawab', 'POST', '/api/ujian/jawab', { id: k.id, jawab: [{ butir: x.id, pilih: Math.floor(Math.random() * 4) }] }, t, d); hasil.jawab++;
        if (x.no % 10 === 0) await minta('keadaan', 'POST', '/api/ujian/keadaan', { id: k.id }, t, d);
        await jeda(PIKIR * (0.35 + Math.random() * 1.3)); // waktu berpikir per soal, rata-rata KT_PIKIR detik
      }
    }
    await minta('maju', 'POST', '/api/ujian/maju', { id: k.id, bagian: k.blok.bagian }, t, d);
  }
  const akhir = await minta('keadaan', 'POST', '/api/ujian/keadaan', { id: k.id }, t, d);
  if (akhir.selesai) hasil.selesai++;
}
const t0 = performance.now();
const jalan = await Promise.allSettled(Array.from({ length: N }, (_, i) => peserta(i)));
const durasi = (performance.now() - t0) / 1000;
hidup = false; await pantau;

// 4. periksa di sisi server: jawaban tersimpan dan nilai terhitung
const akhirP = await minta('pantau', 'GET', '/api/staf/pantau?id=' + se.id, null, pw);
const daftar = akhirP.daftar || [], dinilai = daftar.filter(x => x.hasil).length;
const au = await minta('audit', 'GET', '/api/staf/audit', null, pw);

const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
console.log(`\nHasil uji beban daring: ${N} peserta, ${(durasi / 60).toFixed(1)} menit`);
console.log('Titik akhir'.padEnd(10), 'jumlah'.padStart(7), 'p50 ms'.padStart(8), 'p95 ms'.padStart(8), 'p99 ms'.padStart(8), 'maks'.padStart(8));
for (const [k, v] of Object.entries(ukur)) console.log(k.padEnd(10), String(v.length).padStart(7), pct(v, .5).toFixed(0).padStart(8), pct(v, .95).toFixed(0).padStart(8), pct(v, .99).toFixed(0).padStart(8), Math.max(...v).toFixed(0).padStart(8));
const total = Object.values(ukur).reduce((x, v) => x + v.length, 0);
console.log(`Permintaan: ${total} (${(total / durasi).toFixed(1)}/detik). Galat (termasuk yang berhasil dicoba ulang): ${JSON.stringify(galat)}`);
const gagal = jalan.filter(x => x.status === 'rejected');
console.log(`Peserta gagal: ${gagal.length}${gagal.length ? ' — ' + [...new Set(gagal.map(x => x.reason.message))].slice(0, 5).join(' | ') : ''}`);
console.log(`Selesai: ${hasil.selesai}/${N}. Jawaban terkirim: ${hasil.jawab}. Dinilai server: ${dinilai}/${N}. Audio terbuka utuh: ${hasil.audioUtuh}/${hasil.audioTotal}. Rantai audit utuh: ${au.utuh}.`);

// 5. bersihkan
if (process.env.KT_SIMPAN !== '1') { const b = await minta('bersih', 'POST', '/api/staf/uji/bersihkan', {}, pw); console.log(`Data uji dihapus: ${b.peserta} peserta, ${b.percobaan} percobaan, ${b.sesi} sesi.`); }
process.exit(gagal.length ? 1 : 0);
