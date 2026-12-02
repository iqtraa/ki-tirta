// Uji beban: 150 peserta serentak mengerjakan formulir penuh 50/40/50 dengan audio terenkripsi,
// ditambah satu pengawas yang memantau. Jam server dipercepat; urutan permintaan sama dengan peramban.
//   node uji/beban.mjs [jumlah=150]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes, createDecipheriv } from 'node:crypto';
import { buat } from '../server.mjs';
import { CETAK_BIRU_ITP } from '../lib/skor.mjs';

const N = +process.argv[2] || 150;
const berkas = path.join(os.tmpdir(), `kt-beban-${Date.now()}.db`);
let kini = Date.parse('2026-12-10T01:00:00Z');
const a = await buat({ berkas, jam: () => kini, contoh: false, env: {} });
await new Promise(r => a.server.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${a.server.address().port}`;

// ---- bank tiruan penuh + audio 240 KB per set Listening
const q = [], audio = randomBytes(240_000); audio.write('RIFF', 0);
q.push(['insert into berkas(id,mime,data,ukuran,cap,asal,jam) values(?,?,?,?,?,?,?)', 'aud', 'audio/wav', audio, audio.length, 'x', 'beban', kini]);
for (const b of CETAK_BIRU_ITP) for (const [part, n] of b.part) {
  const per = part === 'A' ? 1 : part === 'R' ? 10 : part === 'B' ? 4 : part === 'C' ? 4 : 1;
  for (let s = 0; s < n / per + 2; s++) { const k = `T${part}${s}`; q.push(['insert into bank(id,bagian,part,kolam,judul,stimulus,audio,status,penulis,penelaah) values(?,?,?,?,?,?,?,?,?,?)', k, b.bagian, part, 'ujian', 'set ' + k, 'teks bacaan', b.bagian === 'L' ? 'aud' : null, 'siap', 'x', 'y']);
    for (let i = 1; i <= per; i++) q.push(['insert into butir values(?,?,?,?,?,?,?,?,?)', `${k}-${i}`, k, i, 'soal', '["a","b","c","d"]', 2, b.bagian + ': uji', 2, '']); }
}
q.push(['insert into skema values(?,?,?,?,?,?)', 'k', 'Linear', JSON.stringify({ jenis: 'linear', sumber: 'uji', level: [{ nama: 'A', min: 310 }, { nama: 'B', min: 500 }] }), 'disahkan', 'sa1', 'sa2']);
for (let i = 0; i < N; i++) q.push(['insert into peserta values(?,?,?,?)', 'B' + String(i).padStart(4, '0'), 'Peserta ' + i, ['Proses', 'Mesin', 'Instrumentasi'][i % 3], 'KODE' + String(i).padStart(4, '0')]);
await a.batch(q);

// ---- pengukur
const ukur = {}, galat = {};
async function minta(nama, m, p, b, t, d, biner) {
  const t0 = performance.now();
  for (let c = 0; ; c++) {
    let r; try { r = await fetch(URL0 + p, { method: m, headers: { authorization: 'Bearer ' + (t || ''), 'x-perangkat': d || '' }, body: m === 'POST' ? JSON.stringify(b || {}) : undefined }); } catch (e) { if (c < 3) continue; throw e; }
    (ukur[nama] ||= []).push(performance.now() - t0);
    if (!r.ok) { galat[nama + ' ' + r.status] = (galat[nama + ' ' + r.status] || 0) + 1; const x = await r.json().catch(() => ({})); throw new Error(`${nama} ${r.status} ${x.galat}`); }
    return biner ? Buffer.from(await r.arrayBuffer()) : r.json();
  }
}
const jeda = ms => new Promise(r => setTimeout(r, ms));

// ---- pengawas membuat sesi sertifikat dan memantau
const sa = (await a.satu("select kode from akun where id='adm1'")).kode;
const pw = (await minta('masuk', 'POST', '/api/masuk', { akun: 'adm1', kode: sa })).token;
const se = await minta('sesi', 'POST', '/api/staf/sesi', { nama: 'Beban', tujuan: 'sertifikat', skema: 'k', perangkat: ['komputer', 'laptop', 'hp'], mulai: kini, tutup: kini + 130 * 60e3 }, pw);
let hidup = true;
const pantau = (async () => { while (hidup) { await minta('pantau', 'GET', '/api/staf/pantau?id=' + se.id, null, pw).catch(() => {}); await jeda(1500); } })();

// ---- peserta
const BLOK = CETAK_BIRU_ITP.map(b => b.menit * 60e3);
const mulaiBlok = [0, BLOK[0], BLOK[0] + BLOK[1]];
let fase = 0; const gerbang = [[], [], []];
const tunggu = f => new Promise(r => fase >= f ? r() : gerbang[f].push(r));
const majuFase = f => { fase = f; kini = Date.parse('2026-12-10T01:00:00Z') + mulaiBlok[f] + 1000; gerbang[f].splice(0).forEach(r => r()); };
const hasil = { lulus: 0, audioUtuh: 0 };
async function peserta(i) {
  const nim = 'B' + String(i).padStart(4, '0');
  await jeda(Math.random() * 3000); // datang tidak bersamaan, seperti di ruang ujian
  const t = (await minta('masuk', 'POST', '/api/masuk', { nim, kode: 'KODE' + String(i).padStart(4, '0') })).token;
  await minta('saya', 'GET', '/api/saya', null, t);
  let k = await minta('mulai', 'POST', '/api/ujian/mulai', { kode: se.kode, ruang: (await minta('ruang', 'GET', '/api/staf/ruang?id=' + se.id, null, pw)).kode, perangkat: ['komputer', 'laptop', 'hp'][i % 3] }, t); const d = k.lanjut;
  hasil.audioTotal = (hasil.audioTotal || 0) + k.unduh.length; const seg = {}; for (const sid of k.unduh) seg[sid] = await minta('paket', 'GET', `/api/ujian/paket?id=${k.id}&set=${sid}`, null, t, d, true);
  for (let f = 0; f < 3; f++) {
    await tunggu(f);
    k = await minta('keadaan', 'POST', '/api/ujian/keadaan', { id: k.id }, t, d);
    const sets = k.blok.sets;
    for (const s of sets) {
      if (s.audio) { const r = await minta('putar', 'POST', '/api/ujian/putar', { id: k.id, set: s.id }, t, d), b = seg[s.id];
        const c = createDecipheriv('aes-256-gcm', Buffer.from(r.kunci, 'base64'), b.subarray(0, 12)); c.setAuthTag(b.subarray(-16)); if (Buffer.concat([c.update(b.subarray(12, -16)), c.final()]).equals(audio)) hasil.audioUtuh++; }
      // jawab satu per satu: tiga dari empat benar (kunci asli indeks 2)
      for (const x of s.butir) { const pilih = x.no % 4 ? x.opsi.indexOf('c') : x.opsi.indexOf('a'); await minta('jawab', 'POST', '/api/ujian/jawab', { id: k.id, jawab: [{ butir: x.id, pilih }] }, t, d); if (x.no % 10 === 0) await minta('keadaan', 'POST', '/api/ujian/keadaan', { id: k.id }, t, d); await jeda(20 + Math.random() * 60); }
    }
    if (f === 2) selesai++;
    if (++siapFase[f] === N && f < 2) majuFase(f + 1);
  }
}
let selesai = 0; const siapFase = [0, 0, 0];
const t0 = performance.now();
const jalan = await Promise.allSettled(Array.from({ length: N }, (_, i) => peserta(i)));
kini += 200 * 60e3; hidup = false; await pantau;
const durasi = (performance.now() - t0) / 1000;

// ---- periksa integritas: tiap peserta 140 jawaban, skor sesuai pola jawaban
const P = await a.semua('select p.id, (select count(*) from jawab where percobaan=p.id) n from percobaan p');
const benarHarus = { L: 38, S: 30, R: 38 };
const s1 = (await minta('masuk', 'POST', '/api/masuk', { akun: 'sa1', kode: (await a.satu("select kode from akun where id='sa1'")).kode })).token; // admin tidak melihat nilai sesi sertifikat
const akhir = await minta('pantau', 'GET', '/api/staf/pantau?id=' + se.id, null, s1);
const au = await minta('audit', 'GET', '/api/staf/audit', null, s1);
let cocok = 0; for (const x of akhir.daftar) { const h = x.hasil?.bagian; if (h && h.L.x === benarHarus.L && h.S.x === benarHarus.S && h.R.x === benarHarus.R) cocok++; }

const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
console.log(`\nUji beban Ki-Tirta: ${N} peserta, ${durasi.toFixed(1)} detik`);
console.log('Titik akhir'.padEnd(10), 'jumlah'.padStart(7), 'p50 ms'.padStart(8), 'p95 ms'.padStart(8), 'p99 ms'.padStart(8), 'maks'.padStart(8));
for (const [k, v] of Object.entries(ukur)) console.log(k.padEnd(10), String(v.length).padStart(7), pct(v, .5).toFixed(0).padStart(8), pct(v, .95).toFixed(0).padStart(8), pct(v, .99).toFixed(0).padStart(8), Math.max(...v).toFixed(0).padStart(8));
const total = Object.values(ukur).reduce((x, v) => x + v.length, 0);
console.log(`Permintaan: ${total} (${(total / durasi).toFixed(0)}/detik). Galat: ${JSON.stringify(galat)}`);
console.log(`Peserta gagal: ${jalan.filter(x => x.status === 'rejected').length}${jalan.find(x => x.status === 'rejected') ? ' — ' + jalan.find(x => x.status === 'rejected').reason.message : ''}`);
console.log(`Selesai: ${selesai}/${N}. Jawaban tersimpan lengkap (140): ${P.filter(x => x.n === 140).length}/${N}. Skor sesuai pola: ${cocok}/${N}. Audio terbuka utuh: ${hasil.audioUtuh}/${hasil.audioTotal}. Rantai audit utuh: ${au.utuh}.`);
if (cocok < N) console.log('Contoh hasil:', JSON.stringify(akhir.daftar[0]?.hasil?.bagian));
a.server.close(); a.tutup(); for (const x of ['', '-wal', '-shm']) try { fs.rmSync(berkas + x, { force: true }); } catch {}
process.exit(jalan.some(x => x.status === 'rejected') || cocok < N ? 1 : 0);
