import test from 'node:test';
import assert from 'node:assert/strict';
import { hitung, periksaSkema, CETAK_BIRU_ITP } from '../lib/skor.mjs';
import { pilihTepat, rakit } from '../lib/rakit.mjs';
import { buat } from '../server.mjs';

const lin = { jenis: 'linear', sumber: 'uji', level: [{ nama: 'A', min: 310 }, { nama: 'B', min: 500 }] };
test('skor ITP: ujung 310 dan 677', () => {
  assert.equal(hitung(lin, { L: [0, 50], S: [0, 40], R: [0, 50] }).total, 310);
  assert.equal(hitung(lin, { L: [50, 50], S: [40, 40], R: [50, 50] }).total, 677);
  assert.equal(hitung(lin, { L: [50, 50], S: [40, 40], R: [50, 50] }).level, 'B');
});
test('tabel yang tak cocok panjang formulir tidak menghasilkan skor', () => {
  const t = { jenis: 'tabel', tabel: { L: [31, 68], S: [31, 68], R: [31, 67] }, sumber: 'uji', level: lin.level };
  assert.equal(hitung(t, { L: [1, 10], S: [1, 8], R: [1, 10] }).total, null);
});
test('persen berbobot', () => {
  const p = { jenis: 'persen', bobot: { L: 2, S: 1, R: 1 }, sumber: 'x', level: [{ nama: 'A', min: 0 }] };
  assert.equal(hitung(p, { L: [10, 10], S: [0, 10], R: [0, 10] }).total, 50);
  assert.ok(periksaSkema({ ...p, sumber: '' }).length);
  assert.ok(periksaSkema({ ...p, bobot: { L: 0, S: 0, R: 0 } }).length);
});
test('set tidak pernah terpecah dan jumlahnya tepat', () => {
  const b = n => ({ butir: Array(n).fill(0) });
  assert.equal(pilihTepat([b(10), b(9), b(11)], 20).reduce((a, s) => a + s.butir.length, 0), 20);
  assert.equal(pilihTepat([b(10), b(9)], 15), null);
});

let kini = Date.parse('2026-12-01T01:00:00Z');
const a = await buat({ berkas: ':memory:', jam: () => kini, env: {} });
await new Promise(r => a.server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${a.server.address().port}`;
// t = token masuk, d = token perangkat (x-perangkat)
const api = async (m, p, b, t, d) => { const r = await fetch(url + p, { method: m, headers: { authorization: 'Bearer ' + (t || ''), 'x-perangkat': d || '' }, body: m === 'POST' ? JSON.stringify(b || {}) : undefined }); return { s: r.status, ...await r.json().then(x => Array.isArray(x) ? { daftar: x } : x) }; };
const PER = { pengawas: 'adm1', penulis: 'adm1', penelaah: 'sa1', pengesah: 'sa2' };
const staf = async p => (await api('POST', '/api/masuk', { akun: PER[p] || p, kode: (await a.satu('select kode from akun where id=?', PER[p] || p)).kode })).token;
const mhs = async n => (await api('POST', '/api/masuk', { nim: n, kode: (await a.satu('select kode from peserta where nim=?', n)).kode })).token;
const kodeSesi = (await a.satu('select kode from sesi')).kode;
const kunciBenar = async blok => Promise.all(blok.sets.flatMap(x => x.butir.map(async q => { const r = await a.satu('select * from butir where id=?', q.id); return { butir: q.id, pilih: q.opsi.indexOf(JSON.parse(r.opsi)[r.kunci]) }; })));

test('alur ujian: blok tertutup tidak bocor, jam server berkuasa', async () => {
  const t = await mhs('CONTOH01');
  const u = await api('POST', '/api/ujian/mulai', { kode: kodeSesi, perangkat: 'hp' }, t), d = u.lanjut;
  assert.equal(u.s, 200); assert.equal(u.blok.bagian, 'L'); assert.ok(d);
  const s = JSON.stringify(u);
  for (const x of ['Salt was once', 'Not until', '"kunci"', 'barely started']) assert.ok(!s.includes(x), 'bocor: ' + x);
  assert.equal((await api('POST', '/api/ujian/keadaan', { id: u.id }, t)).s, 409, 'tanpa token perangkat ditolak');
  const p1 = await api('POST', '/api/ujian/putar', { id: u.id, set: u.blok.sets[0].id }, t, d); kini += 5000;
  const p2 = await api('POST', '/api/ujian/putar', { id: u.id, set: u.blok.sets[0].id }, t, d);
  assert.equal(p1.mulai, p2.mulai, 'putar ulang tidak mengulang jam');
  const bL = await kunciBenar(u.blok);
  assert.equal((await api('POST', '/api/ujian/jawab', { id: u.id, jawab: bL }, t, d)).diterima, 10);
  assert.equal((await api('POST', '/api/ujian/jawab', { id: u.id, jawab: [{ butir: 'p1-1', pilih: 0 }] }, t, d)).diterima, 0, 'blok belum buka');
  const v = await api('POST', '/api/ujian/maju', { id: u.id, bagian: 'L' }, t, d);
  assert.equal(v.blok.bagian, 'S');
  assert.equal((await api('POST', '/api/ujian/jawab', { id: u.id, jawab: [{ ...bL[0], pilih: 3 }] }, t, d)).diterima, 0, 'blok sudah tutup');
  await api('POST', '/api/ujian/jawab', { id: u.id, jawab: await kunciBenar(v.blok) }, t, d);
  // perangkat lain ditolak, sampai pengawas memindahkan
  const t2 = await mhs('CONTOH01');
  assert.equal((await api('POST', '/api/ujian/mulai', { kode: kodeSesi }, t2)).s, 409);
  const pw = await staf('pengawas');
  assert.equal((await api('POST', '/api/staf/lepas', { id: u.id, alasan: 'laptop mati' }, pw)).s, 200);
  const u2 = await api('POST', '/api/ujian/mulai', { kode: kodeSesi }, t2), d2 = u2.lanjut; assert.equal(u2.s, 200);
  assert.equal((await api('POST', '/api/ujian/keadaan', { id: u.id }, t, d)).s, 409, 'perangkat lama mati');
  // tambahan waktu
  assert.equal((await api('POST', '/api/staf/tambah', { id: u.id, bagian: 'S', menit: 10, alasan: 'akomodasi' }, pw)).s, 200);
  kini += 6 * 60000; // lewat 5 menit asli, masih dalam tambahan
  assert.equal((await api('POST', '/api/ujian/keadaan', { id: u.id }, t2, d2)).blok.bagian, 'S');
  kini += 60 * 60000;
  const z = await api('POST', '/api/ujian/keadaan', { id: u.id }, t2, d2);
  assert.equal(z.selesai, true); assert.deepEqual([z.hasil.bagian.L.x, z.hasil.bagian.S.x, z.hasil.bagian.R.x], [10, 8, 0]);
  assert.equal(z.hasil.total, Math.round((68 + 68 + 31) * 10 / 3));
});
test('audio ujian: diunduh tersegel, kunci hanya keluar saat bagiannya terbuka', async () => {
  const t = await mhs('CONTOH02'), u = await api('POST', '/api/ujian/mulai', { kode: kodeSesi, perangkat: 'laptop' }, t), d = u.lanjut;
  assert.ok(u.unduh.length >= 1, 'daftar unduhan awal');
  const sid = u.unduh[0], f = (s, dd = d) => fetch(`${url}/api/ujian/paket?id=${u.id}&set=${encodeURIComponent(s)}`, { headers: { authorization: 'Bearer ' + t, 'x-perangkat': dd } });
  assert.equal((await fetch(`${url}/api/audio/${sid}`, { headers: { authorization: 'Bearer ' + t } })).status, 403, 'audio ujian tak terbuka langsung');
  assert.equal((await f(sid, 'palsu')).status, 409, 'tanpa perangkat sah');
  assert.equal((await f('la1')).status, 404, 'set di luar formulir');
  const r = await f(sid); assert.equal(r.status, 200); assert.equal(r.headers.get('cache-control'), 'private, no-store');
  const seg = Buffer.from(await r.arrayBuffer()); assert.notEqual(seg.subarray(12, 16).toString(), 'RIFF'); assert.ok(!seg.includes(Buffer.from('RIFF')), 'tidak ada audio polos');
  const k = await api('POST', '/api/ujian/putar', { id: u.id, set: sid }, t, d); assert.equal(k.s, 200);
  const { createDecipheriv } = await import('node:crypto'), c = createDecipheriv('aes-256-gcm', Buffer.from(k.kunci, 'base64'), seg.subarray(0, 12)); c.setAuthTag(seg.subarray(-16));
  const polos = Buffer.concat([c.update(seg.subarray(12, -16)), c.final()]); assert.equal(polos.subarray(0, 4).toString(), 'RIFF');
  const lain = await api('POST', '/api/ujian/putar', { id: u.id, set: 'p1' }, t, d); assert.equal(lain.s, 404, 'kunci set bagian lain tak keluar');
});
test('token: dipalsukan ditolak, kode baru menggugurkan token lama', async () => {
  const t = await mhs('CONTOH03'), [p, g] = t.split('.');
  const palsu = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(p, 'base64url')), i: 'CONTOH01' })).toString('base64url') + '.' + g;
  assert.equal((await api('GET', '/api/saya', null, palsu)).s, 401);
  assert.equal((await api('GET', '/api/saya', null, t)).s, 200);
  const s1 = await staf('sa1'), ad = await staf('adm1');
  assert.equal((await api('GET', '/api/staf/ringkas', null, ad)).s, 200);
  assert.equal((await api('POST', '/api/staf/akun/ubah', { id: 'adm1', kodeBaru: true }, s1)).s, 200);
  assert.equal((await api('GET', '/api/staf/ringkas', null, ad)).s, 401, 'token lama gugur');
});
test('peran dipisah dan mahasiswa tak menyentuh menu staf', async () => {
  const t = await mhs('CONTOH02'), pn = await staf('penulis');
  for (const p of ['/api/staf/ringkas', '/api/staf/bank?id=r1', '/api/staf/sertifikat', '/api/staf/analitik', '/api/staf/audit']) assert.equal((await api('GET', p, null, t)).s, 403, p);
  assert.equal((await api('POST', '/api/staf/telaah', { id: 'x', putusan: 'siap' }, pn)).s, 403);
  const ad = await staf('adm1');
  for (const [p, b] of [['/api/staf/skema/sah', { id: 'k-itp' }], ['/api/staf/sertifikat/usul', { id: 'x' }], ['/api/staf/akun', { id: 'baru', nama: 'Baru', peran: 'super' }], ['/api/staf/telaah', { id: 'x', putusan: 'siap' }], ['/api/staf/integrasi/suara', {}]]) assert.equal((await api('POST', p, b, ad)).s, 403, 'admin: ' + p);
  assert.equal((await api('GET', '/api/staf/audit', null, ad)).s, 403);
  // pembuat-pemeriksa per orang: super admin tak menelaah tulisannya sendiri
  const s1 = await staf('sa1'), w = await api('POST', '/api/staf/bank', { bagian: 'S', part: 'S1', kolam: 'latihan', judul: 'x', asal: 'tulisan sendiri', butir: [{ teks: 'q', opsi: ['a', 'b', 'c', 'd'], kunci: 0, terampil: 'Structure: uji' }] }, s1);
  assert.equal(w.s, 200); assert.equal((await api('POST', '/api/staf/telaah', { id: w.id, putusan: 'siap' }, s1)).s, 403, 'telaah sendiri');
  assert.equal((await api('POST', '/api/staf/telaah', { id: w.id, putusan: 'revisi', catatan: 'kunci ganda' }, await staf('sa2'))).s, 200);
  assert.equal((await a.satu('select status from bank where id=?', w.id)).status, 'revisi');
  // akun: dua super admin aktif wajib tetap ada
  assert.equal((await api('POST', '/api/staf/akun/ubah', { id: 'sa2', aktif: false }, s1)).s, 409);
});
test('rantai audit tetap utuh walau banyak tindakan serentak', async () => {
  const s1 = await staf('sa1');
  const r = await Promise.all(Array.from({ length: 12 }, (_, i) => api('POST', '/api/staf/skema', { nama: 'serentak ' + i, isi: { jenis: 'persen', bobot: { L: 1, S: 1, R: 1 }, sumber: 'uji', level: [{ nama: 'A', min: 0 }] } }, s1)));
  assert.ok(r.every(x => x.s === 200), JSON.stringify(r.find(x => x.s !== 200)));
  const au = await api('GET', '/api/staf/audit', null, s1); assert.equal(au.utuh, true);
});
test('naskah listening: pembicara dikenali, bentuk part diperiksa', async () => {
  const s1 = await staf('sa1');
  const n = await api('POST', '/api/staf/naskah/periksa', { part: 'A', naskah: 'Man : Where are the engineering books?\n\nWoman : Second floor.\nMan: Thanks.\nProfessor Hadi: Welcome.' }, s1);
  assert.deepEqual(n.giliran.map(x => x.suara), ['pria', 'wanita', 'pria', 'wanita']); assert.match(n.saran[0], /Listening B/);
});
test('audio dari naskah: Piper (bawaan) lewat peramban, Windows bila dipilih', async () => {
  const ad = await staf('adm1'), sa = await staf('sa1');
  const w = await api('POST', '/api/staf/bank', { bagian: 'L', part: 'A', kolam: 'latihan', judul: 'Short dialogue: library', asal: 'tulisan sendiri', stimulus: 'Man: Can I borrow five books?\nWoman: Yes, for two weeks.', butir: [{ teks: 'What does the woman say?', opsi: ['No', 'Yes, for two weeks', 'Only one', 'Ask later'], kunci: 1, terampil: 'Listening: detail' }] }, ad);
  assert.equal((await api('POST', '/api/staf/audio/buat', { id: w.id }, ad)).s, 409, 'Piper tidak dibuat di server');
  const x = await api('POST', '/api/staf/audio/siaran', { id: w.id }, ad); assert.equal(x.s, 200, x.galat);
  assert.deepEqual(x.urutan.map(y => y.suara), ['pria', 'wanita', 'narator']); assert.match(x.pilih.pria, /^en_US-/); assert.match(x.asal, /^Piper/);
  const wav = Buffer.alloc(2000); wav.write('RIFF', 0);
  assert.equal((await api('POST', '/api/staf/audio', { id: w.id, data: wav.toString('base64'), asal: 'suara buatan: ' + x.asal }, ad)).s, 200);
  assert.match((await api('GET', '/api/staf/bank?id=' + w.id, null, ad)).audioInfo.asal, /suara buatan: Piper/);
  assert.equal((await api('POST', '/api/staf/integrasi/suara', { mesin: 'piper', pria: 'en_US-bukan-medium', laju: 0.9 }, sa)).s, 400, 'suara di luar daftar berlisensi ditolak');
  assert.equal((await api('POST', '/api/staf/integrasi/suara', { mesin: 'piper', laju: 0.9 }, ad)).s, 403, 'hanya super admin');
  if (process.platform !== 'win32') return;
  assert.equal((await api('POST', '/api/staf/integrasi/suara', { mesin: 'windows', laju: 0.92 }, sa)).s, 200);
  const r = await api('POST', '/api/staf/audio/buat', { id: w.id }, ad); assert.equal(r.s, 200, r.galat); assert.ok(r.ukuran > 20000);
  await api('POST', '/api/staf/integrasi/suara', { mesin: 'piper', laju: 0.92 }, sa);
});
test('latihan tidak pernah memakai soal ujian', async () => {
  const t = await mhs('CONTOH02'), x = await api('GET', '/api/latihan', null, t);
  assert.equal((await a.satu('select kolam from bank where id=?', x.set)).kolam, 'latihan');
  assert.equal((await api('POST', '/api/latihan/jawab', { butir: 'r1-1', pilih: 0 }, t)).s, 404);
  const j = await api('POST', '/api/latihan/jawab', { butir: x.butir, pilih: 0 }, t); assert.equal(typeof j.benar, 'boolean');
  assert.equal((await api('POST', '/api/latihan/jawab', { butir: x.butir, pilih: 0 }, t)).s, 409, 'tak bisa diulang sebelum jatuh tempo');
});
test('sertifikat: hanya formulir penuh, skema sah, dua orang', async () => {
  const pn = await staf('penelaah'), ps = await staf('pengesah'), pw = await staf('pengawas');
  const p = await a.satu("select id from percobaan where nim='CONTOH01'");
  const g = await api('POST', '/api/staf/sertifikat/usul', { id: p.id }, pn); assert.equal(g.s, 409); assert.match(g.galat, /50\/40\/50/);
  const buatSesi = () => api('POST', '/api/staf/sesi', { nama: 'Sertifikasi', tujuan: 'sertifikat', skema: 'k-itp', perangkat: ['komputer', 'hp'], mulai: kini, tutup: kini + 120 * 60000 }, pw);
  assert.equal((await buatSesi()).s, 409, 'skema belum sah');
  assert.equal((await api('POST', '/api/staf/skema/sah', { id: 'k-itp' }, ps)).s, 200);
  assert.match((await buatSesi()).galat, /Bank soal belum cukup/);
  // isi bank tiruan penuh
  const q = [];
  for (const b of CETAK_BIRU_ITP) for (const [part, n] of b.part) { const k = 'T' + part; q.push(['insert into bank(id,bagian,part,kolam,judul,stimulus,audio,status,penulis,penelaah) values(?,?,?,?,?,?,?,?,?,?)', k, b.bagian, part, 'ujian', 't', '', null, 'siap', 'x', 'y']); for (let i = 1; i <= n; i++) q.push(['insert into butir values(?,?,?,?,?,?,?,?,?)', k + '-' + i, k, i, 't', '["a","b","c","d"]', 1, 'uji', 2, '']); }
  await a.batch(q);
  const se = await buatSesi(); assert.equal(se.s, 200);
  const isi = [], tm = await mhs('CONTOH01');
  const tanpa = await api('POST', '/api/ujian/mulai', { kode: se.kode, perangkat: 'hp' }, tm); assert.equal(tanpa.s, 428, 'sesi berpengawas perlu kode ruang');
  assert.equal((await api('POST', '/api/ujian/mulai', { kode: se.kode, perangkat: 'hp', ruang: '0000' === (await api('GET', '/api/staf/ruang?id=' + se.id, null, pw)).kode ? '1111' : '0000' }, tm)).s, 428, 'kode ruang salah');
  const kodeR = (await api('GET', '/api/staf/ruang?id=' + se.id, null, pw)).kode; assert.match(kodeR, /^[0-9]{4}$/);
  kini += 31e3; // satu jendela lewat: kode sebelumnya masih diterima
  for (const n of ['CONTOH01', 'CONTOH03']) { const t = await mhs(n), u = await api('POST', '/api/ujian/mulai', { kode: se.kode, perangkat: 'hp', ruang: kodeR }, t); assert.equal(u.s, 200, u.galat); isi.push(JSON.parse((await a.satu('select form from percobaan where id=?', u.id)).form).blok.map(b => b.sets.map(s => s.id).sort()));
    assert.equal((await api('POST', '/api/ujian/maju', { id: u.id, bagian: 'L' }, t, u.lanjut)).s, 409, 'serentak tak bisa maju'); }
  assert.deepEqual(isi[0], isi[1], 'isi formulir sertifikat sama');
  kini += 61e3; assert.equal((await api('POST', '/api/ujian/mulai', { kode: se.kode, perangkat: 'hp', ruang: kodeR }, await mhs('CONTOH02'))).s, 428, 'kode ruang kedaluwarsa');
  kini += 115 * 60000;
  const t3 = await mhs('CONTOH03'); assert.equal((await api('GET', '/api/saya', null, t3)).riwayat.find(r => r.nama === 'Sertifikasi').hasil, null, 'hasil ditahan sampai sesi tutup');
  const x = await a.satu('select id from percobaan where sesi=? and nim=?', se.id, 'CONTOH03');
  const us = await api('POST', '/api/staf/sertifikat/usul', { id: x.id }, pn); assert.equal(us.s, 200, us.galat);
  assert.equal((await api('GET', '/api/cek?nomor=' + us.nomor)).s, 404, 'usul belum tampil publik');
  assert.equal((await api('POST', '/api/staf/sertifikat/putus', { nomor: us.nomor, putusan: 'terbit' }, pn)).s, 403);
  assert.equal((await api('POST', '/api/staf/sertifikat/putus', { nomor: us.nomor, putusan: 'terbit' }, ps)).s, 400, 'perlu nomor berita acara');
  assert.equal((await api('POST', '/api/staf/sertifikat/putus', { nomor: us.nomor, putusan: 'terbit', dasar: 'BA/UB/01/2026' }, ps)).s, 200);
  const c = await api('GET', '/api/cek?nomor=' + us.nomor); assert.equal(c.utuh, true); assert.equal(c.status, 'terbit'); assert.equal(c.ttd.direktur.jabatan.startsWith('Direktur'), true); assert.ok(!c.nim.includes('NTOH'));
  await a.jalan("update sertifikat set isi=replace(isi,'\"total\":','\"total\":9') where nomor=?", us.nomor);
  assert.equal((await api('GET', '/api/cek?nomor=' + us.nomor)).utuh, false, 'ubahan terdeteksi');
  assert.equal((await api('GET', '/api/staf/audit', null, ps)).utuh, true);
  const an = await api('GET', '/api/staf/analitik', null, ps);
  assert.equal(an.s, 200); assert.ok(an.alat.every(x => x.rata === null) && Object.values(an.prodi).every(t => !Object.keys(t).length), 'kelompok kecil tak keluar');
});
test('pembatas tebakan kode', async () => {
  let s; for (let i = 0; i < 9; i++) s = (await api('POST', '/api/masuk', { nim: 'CONTOH02', kode: 'SALAH' })).s; assert.equal(s, 429);
});
test('berkas di luar public tak terbaca', async () => { for (const p of ['/..%2fserver.mjs', '/%2e%2e/data/ki-seba.db', '/..%5cserver.mjs', '/../package.json']) assert.notEqual((await fetch(url + p)).status, 200); });
test.after(() => { a.server.close(); a.tutup(); });
