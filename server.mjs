// Ki-Tirta: server Node. Lokal: berkas SQLite. Online (Vercel): Turso + layanan Google.
// Tidak ada keadaan di memori: token ditandatangani, pembatas percobaan dan audio disimpan di basis data.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, randomInt, createHash, createHmac, createCipheriv, timingSafeEqual } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CETAK_BIRU_ITP, hitung, periksaSkema, kuasa, analisisButir } from './lib/skor.mjs';
import { rakit, jadwal } from './lib/rakit.mjs';
import { isiContoh } from './lib/contoh.mjs';
import { sambung } from './lib/db.mjs';
import { google } from './lib/google.mjs';
import { urai, periksaNaskah, buatAudio, mesinTersedia, siaran, SUARA_AWAL, PIPER, GOOGLE_AWAL } from './lib/suara.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const J = s => JSON.parse(s);
const id = p => p + randomBytes(6).toString('hex');
const kodeAcak = n => Array.from({ length: n }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[randomInt(31)]).join('');
const sha = s => createHash('sha256').update(s).digest('hex');
const sama = (a, b) => timingSafeEqual(Buffer.from(sha(String(a))), Buffer.from(sha(String(b))));
class Galat extends Error { constructor(s, m) { super(m); this.s = s; } }
const tuntut = (c, s, m) => { if (!c) throw new Galat(s, m); };
const TUJUAN = ['latihan', 'penempatan', 'sertifikat'];
const PERANGKAT = ['komputer', 'laptop', 'hp'];
// Dua peran. Super admin boleh semua. Admin mengerjakan operasional, tidak memutuskan mutu.
// Pemisahan pembuat-pemeriksa dijaga per ORANG (akun), bukan per peran.
export const PERAN = { super: 'Super admin', admin: 'Admin' };
export const KUASA = {
  'bank.lihat': 'Melihat bank soal dan kunci', 'bank.tulis': 'Menulis dan merevisi set soal, membuat atau mengunggah audio',
  'bank.telaah': 'Menelaah set soal (bukan tulisan sendiri)', 'sesi.kelola': 'Membuat sesi ujian',
  'sesi.awas': 'Mengawasi: tambah waktu, pindah perangkat, catat kejadian', 'peserta.kelola': 'Mengimpor peserta dan melihat kode akses',
  'catatan.selesai': 'Menyelesaikan catatan kejadian', 'skema.usul': 'Mengusulkan skema penilaian', 'skema.sah': 'Mengesahkan skema (bukan usulan sendiri)',
  'sertifikat.usul': 'Mengusulkan sertifikat', 'sertifikat.terbit': 'Menerbitkan atau mencabut sertifikat (bukan usulan sendiri)',
  'analitik': 'Melihat analitik', 'audit': 'Melihat rantai audit', 'akun': 'Mengelola akun, penanda tangan, dan integrasi Google',
};
const KUASA_ADMIN = ['bank.lihat', 'bank.tulis', 'sesi.kelola', 'sesi.awas', 'peserta.kelola', 'analitik'];
export const kuasaPeran = p => p === 'super' ? Object.keys(KUASA) : p === 'admin' ? KUASA_ADMIN : [];

const SKEMA_SQL = `
create table if not exists akun(id text primary key, nama text, jabatan text, peran text, kode text, aktif int, dibuat int);
create table if not exists atur(k text primary key, v text);
create table if not exists peserta(nim text primary key, nama text, prodi text, kode text);
create table if not exists bank(id text primary key, bagian text, part text, kolam text, judul text, stimulus text, audio text, status text, penulis text, penelaah text, catatan text, ubah int);
create table if not exists butir(id text primary key, bank text, no int, teks text, opsi text, kunci int, terampil text, jenjang int, bahas text);
create index if not exists butir_bank on butir(bank);
create table if not exists skema(id text primary key, nama text, isi text, status text, pengusul text, pengesah text);
create table if not exists sesi(id text primary key, nama text, tujuan text, kode text, mulai int, tutup int, serentak int, perangkat text, awas int, skema text, cetak text, contoh int);
create index if not exists sesi_kode on sesi(kode);
create table if not exists percobaan(id text primary key, sesi text, nim text, token text, form text, mulai int, selesai int, tambahan text, awal text, perangkat text, ket text, hasil text, skema text, unique(sesi,nim));
create index if not exists percobaan_nim on percobaan(nim);
create table if not exists jawab(percobaan text, butir text, pilih int, jam int, primary key(percobaan,butir));
create table if not exists putar(percobaan text, bank text, jam int, primary key(percobaan,bank));
create table if not exists peristiwa(percobaan text, jam int, jenis text, ket text);
create index if not exists peristiwa_p on peristiwa(percobaan, jenis);
create table if not exists sertifikat(nomor text primary key, percobaan text unique, status text, pengusul text, pengesah text, isi text, cap text, jam int, dasar text);
create table if not exists latih(nim text, butir text, kotak int, jatuh int, coba int, benar int, primary key(nim,butir));
create table if not exists audit(no integer primary key, jam int, aktor text, aksi text, data text, lalu text, cap text);
create table if not exists berkas(id text primary key, mime text, data blob, ukuran int, cap text, drive text, asal text, jam int);
create table if not exists coba(k text primary key, n int, t int);
create trigger if not exists audit_rantai before insert on audit when new.lalu is not coalesce((select cap from audit order by no desc limit 1), '') begin select raise(abort, 'audit-lomba'); end;`;

// Tab yang diisi pengelola untuk mendaftarkan mahasiswa. Aplikasi hanya membacanya, tidak pernah menimpanya.
// Tab "Peserta" tetap salinan daftar resmi dari aplikasi dan ditulis ulang setiap sinkron.
const TAB_IMPOR = 'Impor Peserta', JUDUL_IMPOR = ['NIM', 'Nama', 'Prodi'];
export const TTD_AWAL = {
  ketua: { nama: '(Nama Ketua Unit Bahasa)', jabatan: 'Ketua Unit Bahasa', nip: '' },
  direktur: { nama: '(Nama Direktur)', jabatan: 'Direktur Politeknik Industri Petrokimia Banten', nip: '' },
};
const KEPALA = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY', 'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'content-security-policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; media-src 'self' blob:; img-src 'self' data:; connect-src 'self' https://huggingface.co https://*.huggingface.co https://*.hf.co; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" };

export async function buat({ berkas = path.join(DIR, 'data', 'ki-tirta.db'), jam = Date.now, contoh = true, dirAudio = path.join(DIR, 'audio'), env = process.env } = {}) {
  const jauh = env.TURSO_DATABASE_URL;
  if (!jauh && berkas !== ':memory:') fs.mkdirSync(path.dirname(berkas), { recursive: true });
  const db = sambung({ url: jauh || (berkas === ':memory:' ? ':memory:' : pathToFileURL(berkas).href), authToken: env.TURSO_AUTH_TOKEN });
  if (!jauh) await db.skrip('pragma journal_mode=wal; pragma busy_timeout=5000;');
  const { satu, semua, jalan, batch } = db;
  // Jalur cepat cold start: bila versi skema di basis data sudah sama, lewati skrip skema dan tulisan awal.
  // Tanpa ini, setiap instans Vercel baru menulis DDL dan berebut kunci tulis dengan jawaban peserta saat ujian ramai.
  const VERSI = sha(SKEMA_SQL + '|awal-1').slice(0, 16);
  const cepat = (await satu("select v from atur where k='skema'").catch(() => null))?.v === VERSI;
  if (!cepat) await db.skrip(SKEMA_SQL);

  // rahasia penanda token dan kunci audio: dari lingkungan, atau dibuat sekali dan disimpan
  if (!cepat) await jalan("insert or ignore into atur values('rahasia',?)", randomBytes(32).toString('hex'));
  const rahasia = env.KT_RAHASIA || (await satu("select v from atur where k='rahasia'")).v;
  const hmac = s => createHmac('sha256', rahasia).update(s).digest();

  // semua tulisan berganda + catatan audit dikirim sebagai satu batch; rantai audit dijaga pemicu, diulang bila berlomba
  async function tulis(daftar, aktor, aksi, data) {
    for (let i = 0; ; i++) {
      let au = null;
      if (aksi) { const l = (await satu('select cap from audit order by no desc limit 1'))?.cap || '', t = jam(), d = JSON.stringify(data); au = ['insert into audit(jam,aktor,aksi,data,lalu,cap) values(?,?,?,?,?,?)', t, aktor, aksi, d, l, sha([t, aktor, aksi, d, l].join('|'))]; }
      try { return await batch([...daftar, au]); }
      catch (e) { if (!/audit-lomba/.test(e.message) || i > 6) throw e; await new Promise(r => setTimeout(r, 15 + Math.random() * 60)); }
    }
  }
  const audit = (aktor, aksi, data) => tulis([], aktor, aksi, data);

  if (!cepat) {
  if (!await satu('select 1 from akun')) await batch([['sa1', 'Super Admin 1', 'Pengelola Ki-Tirta', 'super'], ['sa2', 'Super Admin 2', 'Pengelola Ki-Tirta', 'super'], ['adm1', 'Admin Contoh', 'Tim Unit Bahasa', 'admin']]
    .map(([i, n, j, p]) => ['insert or ignore into akun values(?,?,?,?,?,1,?)', i, n, j, p, kodeAcak(10), jam()]));
  await jalan("insert or ignore into atur values('ttd',?)", JSON.stringify(TTD_AWAL));
  await jalan("insert or ignore into atur values('suara',?)", JSON.stringify(SUARA_AWAL));
  const bacaAudio = k => { const f = path.join(dirAudio, `contoh-${k}.wav`); return fs.existsSync(f) ? fs.readFileSync(f) : null; };
  if (contoh && !await satu('select 1 from bank')) { await batch(isiContoh({ jam, kodeAcak, audio: bacaAudio })); await audit('sistem', 'isi-contoh', { set: 23 }); }
  // pindahan: audio lama yang masih berupa nama berkas di folder audio/
  for (const b of await semua('select distinct audio from bank where audio is not null and audio not in (select id from berkas)')) {
    const f = path.join(dirAudio, path.basename(b.audio)); if (!fs.existsSync(f)) continue;
    const d = fs.readFileSync(f); await jalan('insert or ignore into berkas(id,mime,data,ukuran,cap,asal,jam) values(?,?,?,?,?,?,?)', b.audio, f.endsWith('.mp3') ? 'audio/mpeg' : 'audio/wav', d, d.length, sha(d), 'pindahan berkas lokal', jam());
  }
  }

  let G = null, galatG = null; try { G = google(env); } catch (e) { galatG = e.message; }
  // mesin suara dipilih super admin; Piper (di peramban) selalu tersedia dan menjadi bawaan
  const asli = mesinTersedia(G);
  const mesinKini = async () => { const m = (await atur('suara')).mesin; return m === 'google' && G ? 'google' : m === 'windows' && asli === 'windows' ? 'windows' : 'piper'; };
  const tersedia = ['piper', ...(G ? ['google'] : []), ...(process.platform === 'win32' && !env.VERCEL ? ['windows'] : [])];
  let tunggu = p => p.catch(() => {}); // di Vercel diganti waitUntil agar kerja latar selesai sesudah balasan
  if (env.VERCEL) try { const { waitUntil } = await import('@vercel/functions'); tunggu = p => waitUntil(p.catch(e => console.error(e))); } catch {}

  // ---- token tanpa memori server: {jenis, id, sampai, sidik kode}. Kode diganti = semua token lama gugur.
  const sidik = k => sha('sidik|' + k).slice(0, 16);
  const terbitkan = o => { const p = Buffer.from(JSON.stringify(o)).toString('base64url'); return p + '.' + hmac('tok|' + p).toString('base64url'); };
  async function siapa(tk) {
    const [p, t] = String(tk || '').split('.'); if (!p || !t || t.length > 64) return null;
    const benar = hmac('tok|' + p).toString('base64url'); if (t.length !== benar.length || !timingSafeEqual(Buffer.from(t), Buffer.from(benar))) return null;
    let o; try { o = J(Buffer.from(p, 'base64url').toString()); } catch { return null; }
    if (!(o.s > jam())) return null;
    if (o.j === 'staf') { const a = await satu('select * from akun where id=? and aktif=1', o.i); return a && sidik(a.kode) === o.c ? { jenis: 'staf', id: a.id, peran: a.peran, nama: a.nama, jabatan: a.jabatan } : null; }
    if (o.j === 'mhs') { const m = await satu('select * from peserta where nim=?', o.i); return m && sidik(m.kode) === o.c ? { jenis: 'mhs', nim: m.nim, nama: m.nama, prodi: m.prodi } : null; }
    return null;
  }

  const boleh = (u, k) => u?.jenis === 'staf' && kuasaPeran(u.peran).includes(k);
  const hanyaStaf = (u, k) => { tuntut(u, 401, 'Sesi masuk berakhir. Masuk lagi.'); tuntut(u.jenis === 'staf', 403, 'Khusus pengelola.'); tuntut(!k || boleh(u, k), 403, 'Peran Anda tidak berwenang untuk tindakan ini.'); };
  const hanyaMhs = u => { tuntut(u, 401, 'Sesi masuk berakhir. Masuk lagi.'); tuntut(u.jenis === 'mhs', 403, 'Khusus mahasiswa.'); };
  let namaAkun = null; const nama = async i => { namaAkun ||= new Map((await semua('select id,nama from akun')).map(a => [a.id, a.nama])); return namaAkun.get(i) || (['contoh', 'sistem'].includes(i) ? 'data contoh' : i); };
  const ttd = async () => J((await satu("select v from atur where k='ttd'")).v);
  const atur = async k => { const r = await satu('select v from atur where k=?', k); return r ? J(r.v) : null; };
  if (!cepat) { const sv = await atur('suara'); if (!sv?.mesin) await jalan("update atur set v=? where k='suara'", JSON.stringify(SUARA_AWAL));
    await jalan("insert into atur values('skema',?) on conflict(k) do update set v=excluded.v", VERSI); }
  const simpanAtur = (k, v) => jalan('insert into atur values(?,?) on conflict(k) do update set v=excluded.v', k, JSON.stringify(v));
  const daftarId = form => JSON.stringify(form.blok.flatMap(b => b.sets.flatMap(s => s.butir.map(q => q.id))));
  const butirDari = async ids => new Map((await semua('select * from butir where id in (select value from json_each(?))', JSON.stringify(ids))).map(x => [x.id, x]));
  const bankDari = async ids => new Map((await semua('select * from bank where id in (select value from json_each(?))', JSON.stringify(ids))).map(x => [x.id, x]));
  async function bankLengkap(kolam, status = 'siap') {
    const per = new Map(); for (const b of await semua('select b.* from butir b join bank k on k.id=b.bank where (?1 is null or k.kolam=?1) and (?2 is null or k.status=?2) order by b.bank,b.no', kolam, status)) { b.opsi = J(b.opsi); if (!per.has(b.bank)) per.set(b.bank, []); per.get(b.bank).push(b); }
    return (await semua('select * from bank where (?1 is null or kolam=?1) and (?2 is null or status=?2)', kolam, status)).map(s => ({ ...s, butir: per.get(s.id) || [] }));
  }
  const jad = p => jadwal(J(p.form).blok, p.mulai, J(p.tambahan), J(p.awal));
  const akhir = p => jad(p).at(-1).tutup;

  async function nilai(p) { // menilai dengan skema yang DIBEKUKAN di percobaan
    const form = J(p.form), pilih = new Map((await semua('select butir,pilih from jawab where percobaan=?', p.id)).map(r => [r.butir, r.pilih]));
    const kunci = await butirDari(J(daftarId(form)));
    const benar = { L: [0, 0], S: [0, 0], R: [0, 0] }, terampil = {};
    for (const b of form.blok) for (const s of b.sets) for (const q of s.butir) {
      const k = kunci.get(q.id), ok = pilih.get(q.id) === k.kunci ? 1 : 0;
      benar[b.bagian][0] += ok; benar[b.bagian][1]++;
      const t = terampil[k.terampil] ||= [0, 0]; t[0] += ok; t[1]++;
    }
    return { ...hitung(J(p.skema), benar), terampil };
  }
  async function rampung(p) { return p.selesai || jam() < akhir(p) ? p : tutupkan(p, akhir(p)); }
  async function tutupkan(p, t) {
    await jalan('update percobaan set selesai=?, hasil=? where id=? and selesai is null', t, JSON.stringify(await nilai(p)), p.id);
    return satu('select * from percobaan where id=?', p.id);
  }
  const semuaRampung = async (nim) => { for (const p of await semua('select * from percobaan where selesai is null and (?1 is null or nim=?1)', nim ?? null)) await rampung(p); };

  async function keadaan(p) { // yang boleh dilihat peserta SEKARANG; blok tertutup tidak pernah dikirim
    p = await rampung(p);
    const s = await satu('select * from sesi where id=?', p.sesi), t = jam(), jd = jad(p), form = J(p.form);
    const dasar = { id: p.id, sesi: s.nama, tujuan: s.tujuan, serentak: !!s.serentak, jamServer: t, jadwal: jd.map((x, i) => ({ ...x, nama: form.blok[i].nama, menit: form.blok[i].menit + (J(p.tambahan)[x.bagian] || 0) })), selesai: !!p.selesai };
    if (p.selesai) return { ...dasar, hasil: s.tujuan === 'sertifikat' && t < s.tutup ? null : J(p.hasil), contoh: !!s.contoh, skema: skemaRingkas(J(p.skema)) };
    // audio Listening boleh diunduh lebih dulu (terenkripsi); kuncinya baru keluar saat diputar
    const iL = form.blok.findIndex(b => b.bagian === 'L'), unduh = iL >= 0 && t < jd[iL].tutup ? form.blok[iL].sets.map(x => x.id) : [];
    const bAud = unduh.length ? await bankDari(unduh) : new Map();
    dasar.unduh = unduh.filter(i => bAud.get(i)?.audio);
    const i = jd.findIndex(x => t >= x.buka && t < x.tutup);
    if (i < 0) return { ...dasar, menunggu: true };
    const ids = form.blok[i].sets.flatMap(x => x.butir.map(q => q.id));
    const [bk, bt, pj, pt] = await Promise.all([bankDari(form.blok[i].sets.map(x => x.id)), butirDari(ids),
      semua('select butir,pilih from jawab where percobaan=?', p.id).then(r => new Map(r.map(x => [x.butir, x.pilih]))),
      semua('select bank,jam from putar where percobaan=?', p.id).then(r => new Map(r.map(x => [x.bank, x.jam])))]);
    let no = 0;
    const sets = form.blok[i].sets.map(x => {
      const b = bk.get(x.id);
      return { id: x.id, part: b.part, judul: b.judul, stimulus: b.audio ? null : b.stimulus, audio: !!b.audio, diputar: pt.get(x.id) || null,
        butir: x.butir.map(q => { const d = bt.get(q.id), o = J(d.opsi), v = pj.get(q.id); return { id: q.id, no: ++no, teks: d.teks, opsi: q.urut.map(k => o[k]), pilih: v == null ? null : q.urut.indexOf(v) }; }) };
    });
    return { ...dasar, blok: { i, bagian: form.blok[i].bagian, nama: form.blok[i].nama, sets } };
  }
  const skemaRingkas = k => ({ jenis: k.jenis, nama: k.nama, sumber: k.sumber, disahkan: k.disahkan, level: k.level });
  // perangkat yang sah membawa token perangkat (x-perangkat); token masuk saja tidak cukup
  const milik = async (u, pid, alat) => {
    hanyaMhs(u); const p = await satu('select * from percobaan where id=? and nim=?', String(pid), u.nim); tuntut(p, 404, 'Ujian tidak ditemukan.');
    tuntut(alat && p.token !== 'lepas' && sama(p.token, alat), 409, 'Ujian ini sedang terbuka di perangkat lain. Minta pengawas memindahkan perangkat.'); return p;
  };

  // alasan sebuah hasil belum boleh menjadi sertifikat
  async function halangan(p, s, catatanTerbuka) {
    s ||= await satu('select * from sesi where id=?', p.sesi);
    if (catatanTerbuka === undefined) catatanTerbuka = !!await satu("select 1 from peristiwa where percobaan=? and jenis='catatan-berat' and ket not like 'selesai:%'", p.id);
    const k = J(p.skema), g = [], h = p.hasil ? J(p.hasil) : null;
    if (s.tujuan !== 'sertifikat') g.push('Sesi ini bukan sesi sertifikat.');
    if (s.contoh) g.push('Sesi contoh.');
    if (!p.selesai || !h) g.push('Ujian belum selesai.');
    if (h && h.total === null) g.push(h.alasan);
    if (!k.disahkan) g.push('Skema penilaian belum disahkan saat ujian dikerjakan.');
    const n = Object.fromEntries(J(p.form).blok.map(b => [b.bagian, b.sets.reduce((a, x) => a + x.butir.length, 0)]));
    if (n.L !== 50 || n.S !== 40 || n.R !== 50) g.push(`Formulir ${n.L}/${n.S}/${n.R}, bukan 50/40/50.`);
    if (!s.awas) g.push('Sesi tidak berpengawas.');
    if (catatanTerbuka) g.push('Ada catatan pengawas yang belum diselesaikan.');
    return g;
  }

  // ---- kode ruang: 4 angka yang berganti tiap 30 detik di layar pengawas. Masuk ujian berpengawas wajib menyertakannya,
  // sehingga kode sesi yang bocor ke luar ruangan tidak cukup untuk ikut ujian.
  const JENDELA = 30e3;
  const kodeRuang = (sid, w) => String(hmac('ruang|' + sid + '|' + w).readUInt32BE(0) % 10000).padStart(4, '0');
  const ruangSah = (sid, k) => { const w = Math.floor(jam() / JENDELA); return [w, w - 1].some(x => sama(kodeRuang(sid, x), String(k || '').trim())); };
  const ruangKini = sid => { const t = jam(), w = Math.floor(t / JENDELA); return { kode: kodeRuang(sid, w), sisa: (w + 1) * JENDELA - t, jendela: JENDELA }; };
  // ---- audio terenkripsi: kunci berbeda per peserta per set; hanya keluar saat bagiannya terbuka
  const kunciAudio = (pid, sid) => hmac(`audio|${pid}|${sid}`);
  const segel = (d, k) => { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', k, iv); return Buffer.concat([iv, c.update(d), c.final(), c.getAuthTag()]); };
  const BATAS_UNGGAH = env.VERCEL ? 3.2e6 : 12e6;
  async function simpanAudio(sid, data, mime, asal, aktor) {
    const f = id('a'); await tulis([['insert into berkas(id,mime,data,ukuran,cap,asal,jam) values(?,?,?,?,?,?,?)', f, mime, data, data.length, sha(data), asal, jam()], ['update bank set audio=?, ubah=? where id=?', f, jam(), sid]], aktor, 'bank-audio', { id: sid, cap: sha(data), asal });
    if (G?.folder) tunggu((async () => { const b = await satu('select judul from bank where id=?', sid), r = await G.unggah(`${b.judul.replace(/[^\w .-]+/g, '').slice(0, 60)} - ${sid}.${mime === 'audio/mpeg' ? 'mp3' : 'wav'}`, mime, data); if (r) await jalan('update berkas set drive=? where id=?', r.webViewLink || r.id, f); })());
    sinkronNanti('audio');
    return f;
  }

  // ---- Google Sheets: salinan untuk manajemen. Server tetap sumber kebenaran.
  async function isiSheet() {
    const nm = new Map((await semua('select id,nama from akun')).map(a => [a.id, a.nama]));
    const bank = await semua('select k.*, d.drive from bank k left join berkas d on d.id=k.audio order by k.bagian,k.part,k.judul');
    const per = new Map(); for (const b of await semua('select bank from butir')) { if (!per.has(b.bank)) per.set(b.bank, []); per.get(b.bank).push(b); }
    // Salinan Sheets sengaja TANPA teks soal, opsi, kunci, dan pembahasan: spreadsheet bisa dibuka lebih banyak orang
    // daripada aplikasi, jadi isi ujian hanya tinggal di basis data. Yang disalin cukup untuk memantau kelengkapan bank.
    const bk = [['Set', 'Bagian', 'Part', 'Kolam', 'Status', 'Judul', 'Jumlah butir', 'Penulis', 'Penelaah', 'Audio (Drive)']];
    for (const s of bank) bk.push([s.id, s.bagian, s.part, s.kolam, s.status, s.judul, (per.get(s.id) || []).length, nm.get(s.penulis) || s.penulis, nm.get(s.penelaah) || s.penelaah || '', s.drive || '']);
    const ps = [['NIM', 'Nama', 'Prodi'], ...(await semua('select nim,nama,prodi from peserta order by nim')).map(m => [m.nim, m.nama, m.prodi])];
    const hasil = await semua('select p.*,m.nama,m.prodi,s.nama sesiNama,s.tujuan,s.contoh from percobaan p join peserta m on m.nim=p.nim join sesi s on s.id=p.sesi where p.selesai is not null order by p.selesai desc');
    const tgl = t => new Date(t).toISOString().slice(0, 16).replace('T', ' ');
    const hs = [['Sesi', 'Tujuan', 'Selesai (UTC)', 'NIM', 'Nama', 'Prodi', 'Perangkat', 'Listening', 'Structure', 'Reading', 'Total', 'Jenjang', 'Skema']];
    const rekap = {};
    for (const p of hasil) { const h = J(p.hasil), k = J(p.skema), b = h.bagian; hs.push([p.sesiNama, p.tujuan, tgl(p.selesai), p.nim, p.nama, p.prodi, p.perangkat, b.L.x + '/' + b.L.n, b.S.x + '/' + b.S.n, b.R.x + '/' + b.R.n, h.total ?? '', h.level || '', k.nama]); if (!p.contoh && h.level) { const r = rekap[p.prodi || '-'] ||= {}; r[h.level] = (r[h.level] || 0) + 1; } }
    const lv = [...new Set(Object.values(rekap).flatMap(Object.keys))].sort();
    const rk = [['Prodi', ...lv, 'Jumlah'], ...Object.entries(rekap).map(([p, r]) => [p, ...lv.map(l => r[l] || 0), lv.reduce((a, l) => a + (r[l] || 0), 0)])];
    const url = (env.KT_URL || '').replace(/\/$/, '');
    const sr = [['Nomor', 'Status', 'NIM', 'Nama', 'Prodi', 'Total', 'Jenjang', 'Dasar pengesahan', 'Terbit (UTC)', 'Periksa']];
    for (const c of await semua('select * from sertifikat order by jam desc')) { const i = J(c.isi); sr.push([c.nomor, c.status, i.nim, i.nama, i.prodi, i.total, i.level, c.dasar || '', i.terbit ? tgl(i.terbit) : '', url ? `${url}/#/cek/${c.nomor}` : '']); }
    return { 'Bank Soal': bk, 'Peserta': ps, 'Hasil': hs, 'Rekap Prodi': rk, 'Sertifikat': sr };
  }
  async function sinkron(alasan) {
    tuntut(G?.sheet, 409, 'Google Sheets belum diatur (GOOGLE_SHEET_ID).');
    try { await G.tabMasukan(TAB_IMPOR, JUDUL_IMPOR).catch(() => {}); const r = await G.tulisTab(await isiSheet()); await simpanAtur('sinkron', { jam: jam(), alasan, ok: true }); return r; }
    catch (e) { const m = jelaskanGoogle(e, 'sheet'); await simpanAtur('sinkron', { jam: jam(), alasan, ok: false, galat: m }); throw new Galat(502, 'Sinkron gagal: ' + m); }
  }
  function jelaskanGoogle(e, apa) {
    const s = e?.status || +(/Google (\d{3})/.exec(e?.message || '') || [])[1], surel = G?.email || 'akun layanan';
    const benda = apa === 'drive' ? 'folder arsip audio' : 'spreadsheet';
    if (s === 403 || s === 404) return `${e.message}. Akun layanan ${surel} tidak lagi bisa membuka ${benda}. Bagikan ${benda} itu ke alamat tersebut sebagai Editor. Bila ${benda} berada di drive bersama institusi, setelan drive bersama harus mengizinkan berbagi ke luar organisasi, atau tambahkan alamat itu sebagai anggota drive bersama (Pengelola konten).`;
    return e?.message || String(e);
  }
  function sinkronNanti(alasan) { if (G?.sheet) tunggu(sinkron(alasan)); }

  const R = {
    'POST /api/masuk': async (u, b, { ip }) => {
      const k = sha(ip + '|' + String(b.nim || b.akun).trim().toLowerCase()).slice(0, 32), t = jam();
      let c = await satu('select * from coba where k=?', k); if (!c || t - c.t > 300000) c = { n: 0, t };
      tuntut(c.n < 8, 429, 'Terlalu banyak percobaan. Coba lagi lima menit lagi.');
      let x;
      if (b.akun) { const s = await satu('select * from akun where id=? and aktif=1', String(b.akun).trim().toLowerCase()); if (s && sama(s.kode, String(b.kode || '').trim().toUpperCase())) x = { j: 'staf', i: s.id, c: sidik(s.kode), out: { jenis: 'staf', nama: s.nama, peran: s.peran, id: s.id, jabatan: s.jabatan, kuasa: kuasaPeran(s.peran) } }; }
      else { const s = await satu('select * from peserta where nim=?', String(b.nim || '').trim()); if (s && sama(s.kode, String(b.kode || '').trim().toUpperCase())) x = { j: 'mhs', i: s.nim, c: sidik(s.kode), out: { jenis: 'mhs', nama: s.nama, nim: s.nim, prodi: s.prodi, kuasa: [] } }; }
      if (!x) { await jalan('insert into coba values(?,?,?) on conflict(k) do update set n=excluded.n, t=excluded.t', k, c.n + 1, c.t); throw new Galat(401, 'Nama pengguna/NIM atau kode tidak cocok.'); }
      await jalan('delete from coba where k=? or t<?', k, t - 3600e3);
      if (x.j === 'staf') await audit(x.i, 'masuk', {});
      return { token: terbitkan({ j: x.j, i: x.i, c: x.c, s: t + 12 * 3600e3 }), ...x.out };
    },
    'GET /api/saya': async u => {
      hanyaMhs(u); await semuaRampung(u.nim);
      const sert = new Map((await semua("select c.percobaan,c.nomor from sertifikat c join percobaan p on p.id=c.percobaan where p.nim=? and c.status='terbit'", u.nim)).map(r => [r.percobaan, r.nomor]));
      const riwayat = (await semua('select p.id,p.selesai,p.hasil,s.nama,s.tujuan,s.contoh,s.tutup,p.skema from percobaan p join sesi s on s.id=p.sesi where nim=? order by p.mulai desc', u.nim))
        .map(r => ({ id: r.id, nama: r.nama, tujuan: r.tujuan, contoh: !!r.contoh, selesai: r.selesai, skema: skemaRingkas(J(r.skema)), hasil: r.hasil && !(r.tujuan === 'sertifikat' && jam() < r.tutup) ? J(r.hasil) : null, nomor: sert.get(r.id) }));
      const t = {};
      for (const r of riwayat) if (r.hasil) for (const [k, [b, n]] of Object.entries(r.hasil.terampil)) { const x = t[k] ||= [0, 0]; x[0] += b; x[1] += n; }
      for (const r of await semua('select b.terampil k,sum(l.benar) b,sum(l.coba) n from latih l join butir b on b.id=l.butir where nim=? group by 1', u.nim)) { const x = t[r.k] ||= [0, 0]; x[0] += r.b; x[1] += r.n; }
      for (const r of await semua("select distinct b.terampil k from butir b join bank s on s.id=b.bank where s.status='siap' order by 1")) t[r.k] ||= [0, 0];
      const l = await satu('select count(*) n, coalesce(sum(coba),0) c, coalesce(sum(benar),0) b, coalesce(sum(jatuh<=?),0) j from latih where nim=?', jam(), u.nim);
      return { nama: u.nama, nim: u.nim, prodi: u.prodi, riwayat, terampil: Object.entries(t).map(([k, [b, n]]) => ({ k, b, n, kuasa: kuasa(b, n) })).sort((a, z) => a.kuasa - z.kuasa),
        jatuh: l.j, latih: { soal: l.n, coba: l.c, benar: l.b }, jamServer: jam() };
    },
    'POST /api/ujian/mulai': async (u, b) => {
      hanyaMhs(u);
      const s = await satu('select * from sesi where kode=?', String(b.kode || '').trim().toUpperCase()); tuntut(s, 404, 'Kode sesi tidak dikenal.');
      const t = jam(), pr = PERANGKAT.includes(b.perangkat) ? b.perangkat : 'komputer';
      let p = await satu('select * from percobaan where sesi=? and nim=?', s.id, u.nim);
      if (p) {
        p = await rampung(p);
        if (p.selesai) return keadaan(p);
        // perangkat yang sama membawa token lamanya; perangkat baru menunggu izin pengawas
        tuntut(p.token === 'lepas' || sama(p.token, b.lanjut || ''), 409, 'Ujian ini sudah dimulai di perangkat lain. Minta pengawas memindahkan perangkat.');
        if (p.token === 'lepas' && s.awas) tuntut(ruangSah(s.id, b.ruang), 428, 'Masukkan kode ruang dari layar pengawas.');
      } else {
        if (s.awas) tuntut(ruangSah(s.id, b.ruang), 428, b.ruang ? 'Kode ruang tidak cocok atau sudah berganti. Lihat layar pengawas.' : 'Masukkan kode ruang dari layar pengawas.');
        tuntut(J(s.perangkat).includes(pr), 403, 'Sesi ini tidak mengizinkan pengerjaan dari ' + pr + '.');
        tuntut(t >= s.mulai && t < s.tutup, 403, 'Sesi belum dibuka atau sudah ditutup.');
        const f = rakit(J(s.cetak), await bankLengkap('ujian'), s.tujuan === 'sertifikat' ? s.id : s.id + u.nim, s.id + u.nim);
        tuntut(!f.kurang.length, 409, 'Bank soal belum cukup: ' + f.kurang.join('; '));
        const k = await satu('select * from skema where id=?', s.skema);
        const beku = { ...J(k.isi), id: k.id, nama: k.nama, disahkan: k.status === 'disahkan' };
        await jalan('insert or ignore into percobaan values(?,?,?,?,?,?,null,?,?,?,?,null,?)', id('u'), s.id, u.nim, 'lepas', JSON.stringify({ blok: f.blok }), s.serentak ? s.mulai : t, '{}', '{}', pr, String(b.ket || '').slice(0, 200), JSON.stringify(beku));
        p = await satu('select * from percobaan where sesi=? and nim=?', s.id, u.nim);
      }
      // token perangkat baru; bila dua perangkat berebut, hanya yang menang yang tercatat
      const tok = randomBytes(16).toString('hex'), r = await jalan('update percobaan set token=? where id=? and token=?', tok, p.id, p.token);
      tuntut(r.ubah === 1, 409, 'Ujian ini sudah dimulai di perangkat lain. Minta pengawas memindahkan perangkat.');
      await jalan('insert into peristiwa values(?,?,?,?)', p.id, t, 'buka', pr);
      return { ...await keadaan({ ...p, token: tok }), lanjut: tok };
    },
    'POST /api/ujian/keadaan': async (u, b, c) => keadaan(await milik(u, b.id, c.alat)),
    'POST /api/ujian/jawab': async (u, b, c) => {
      const p = await milik(u, b.id, c.alat), t = jam(), jd = jad(p), tolak = []; tuntut(!p.selesai, 409, 'Ujian sudah selesai.');
      tuntut(Array.isArray(b.jawab) && b.jawab.length <= 200, 400, 'Jawaban tidak terbaca.');
      const peta = new Map(); J(p.form).blok.forEach((x, i) => x.sets.forEach(s => s.butir.forEach(q => peta.set(q.id, [i, q.urut]))));
      const q = [];
      for (const a of b.jawab) {
        const m = peta.get(a?.butir);
        if (!m || !Number.isInteger(a.pilih) || a.pilih < 0 || a.pilih > 3) { tolak.push(a?.butir); continue; }
        const x = jd[m[0]]; if (t < x.buka || t >= x.tutup) { tolak.push(a.butir); continue; } // jam server, bukan jam perangkat
        q.push(['insert into jawab values(?,?,?,?) on conflict do update set pilih=excluded.pilih, jam=excluded.jam', p.id, a.butir, m[1][a.pilih], t]);
      }
      if (q.length) await batch(q);
      return { diterima: q.length, tolak, jamServer: t };
    },
    // unduhan awal: audio set Listening milik peserta ini, tersegel AES-256-GCM. Tanpa kunci isinya data acak.
    'GET /api/ujian/paket': async (u, b, c) => {
      const p = await milik(u, c.q.get('id'), c.alat), sid = c.q.get('set'), form = J(p.form), jd = jad(p);
      const i = form.blok.findIndex(x => x.bagian === 'L' && x.sets.some(s => s.id === sid)); tuntut(i >= 0, 404, 'Audio bukan bagian ujian ini.');
      tuntut(!p.selesai && jam() < jd[i].tutup, 409, 'Bagian Listening sudah ditutup.');
      const a = await satu('select f.data,f.mime from bank k join berkas f on f.id=k.audio where k.id=?', sid); tuntut(a, 404, 'Audio tidak ada.');
      return { biner: segel(a.data, kunciAudio(p.id, sid)), mime: 'application/octet-stream', kepala: { 'x-jenis': a.mime } };
    },
    'POST /api/ujian/putar': async (u, b, c) => {
      const p = await milik(u, b.id, c.alat), t = jam(), i = jad(p).findIndex(x => t >= x.buka && t < x.tutup); tuntut(!p.selesai && i >= 0, 409, 'Bagian sudah ditutup.');
      const x = J(p.form).blok[i].sets.find(s => s.id === b.set); tuntut(x, 404, 'Audio bukan bagian ini.');
      await jalan('insert or ignore into putar values(?,?,?)', p.id, b.set, t);
      return { mulai: (await satu('select jam from putar where percobaan=? and bank=?', p.id, b.set)).jam, jamServer: t, kunci: kunciAudio(p.id, b.set).toString('base64') };
    },
    'POST /api/ujian/maju': async (u, b, c) => {
      const p = await milik(u, b.id, c.alat), s = await satu('select serentak from sesi where id=?', p.sesi), t = jam(); tuntut(!p.selesai, 409, 'Ujian sudah selesai.');
      tuntut(!s.serentak, 409, 'Pada sesi serentak, bagian berpindah menurut jadwal.');
      const jd = jad(p), i = jd.findIndex(x => t >= x.buka && t < x.tutup); tuntut(i >= 0 && jd[i].bagian === b.bagian, 409, 'Bagian sudah berpindah.');
      const a = J(p.awal); a[b.bagian] = t; await jalan('update percobaan set awal=? where id=?', JSON.stringify(a), p.id);
      return keadaan(await satu('select * from percobaan where id=?', p.id));
    },
    'POST /api/ujian/peristiwa': async (u, b, c) => {
      const p = await milik(u, b.id, c.alat); tuntut(['keluar', 'kembali', 'luring'].includes(b.jenis), 400, 'Jenis tidak dikenal.');
      if (!p.selesai) await jalan('insert into peristiwa select ?,?,?,? where (select count(*) from peristiwa where percobaan=?) < 500', p.id, jam(), b.jenis, String(b.ket || '').slice(0, 100), p.id);
      return { ok: true };
    },
    // ---- latihan: soal dari kolam 'latihan' saja
    'GET /api/latihan': async (u, b, c) => {
      hanyaMhs(u);
      const t = (await R['GET /api/saya'](u)).terampil, lemah = new Map(t.map(x => [x.k, x.kuasa])), bank = await bankLengkap('latihan');
      const st = new Map((await semua('select * from latih where nim=?', u.nim)).map(r => [r.butir, r]));
      let j = bank.flatMap(s => s.butir.map(q => ({ s, q, l: st.get(q.id) })));
      const fokus = c.q.get('k'), jf = fokus ? j.filter(x => x.q.terampil === fokus) : [];
      if (jf.some(x => !x.l || x.l.jatuh <= jam())) j = jf; // fokus keterampilan bila masih ada soal yang boleh dikerjakan
      tuntut(j.length, 404, 'Belum ada soal latihan.');
      const jatuh = j.filter(x => x.l && x.l.jatuh <= jam()), baru = j.filter(x => !x.l);
      const urut = a => a.sort((x, y) => (lemah.get(x.q.terampil) ?? .5) - (lemah.get(y.q.terampil) ?? .5) || x.q.jenjang - y.q.jenjang);
      const p = urut(jatuh)[0] || urut(baru)[0];
      if (!p) return { habis: true, berikut: Math.min(...j.map(x => x.l.jatuh)) };
      const x = p.q;
      return { alasan: jatuh.length ? 'Saatnya diulang' : 'Keterampilan yang perlu dikuatkan', terampil: x.terampil, jenjang: x.jenjang, part: p.s.part, set: p.s.id, audio: !!p.s.audio, stimulus: p.s.audio ? null : p.s.stimulus, butir: x.id, teks: x.teks, opsi: x.opsi };
    },
    'POST /api/latihan/jawab': async (u, b) => {
      hanyaMhs(u);
      const q = await satu("select b.*,k.stimulus,k.audio from butir b join bank k on k.id=b.bank where b.id=? and k.kolam='latihan' and k.status='siap'", String(b.butir)); tuntut(q, 404, 'Soal tidak ditemukan.');
      tuntut(Number.isInteger(b.pilih) && b.pilih >= 0 && b.pilih < 4, 400, 'Pilih satu jawaban.');
      const l = await satu('select * from latih where nim=? and butir=?', u.nim, q.id);
      tuntut(!l || l.jatuh <= jam(), 409, 'Soal ini belum waktunya diulang.');
      const ok = b.pilih === q.kunci ? 1 : 0, kotak = ok ? Math.min(5, (l?.kotak || 0) + 1) : 0, hari = [0, 1, 3, 7, 14, 30][kotak];
      const jt = jam() + (ok ? hari * 864e5 : 10 * 60e3);
      await jalan('insert into latih values(?,?,?,?,1,?) on conflict do update set kotak=excluded.kotak,jatuh=excluded.jatuh,coba=coba+1,benar=benar+excluded.benar', u.nim, q.id, kotak, jt, ok);
      return { benar: !!ok, kunci: q.kunci, bahas: q.bahas, naskah: q.audio ? q.stimulus : null, jatuh: jt };
    },
    // ---- staf
    'GET /api/staf/ringkas': async u => {
      hanyaStaf(u); await semuaRampung();
      const bank = await semua('select b.id,b.bagian,b.part,b.kolam,b.judul,b.audio,b.status,b.penulis,b.penelaah,b.catatan,b.ubah,(select count(*) from butir where bank=b.id) n from bank b order by bagian,part,judul');
      const tersedia = {}; for (const x of bank) if (x.kolam === 'ujian' && x.status === 'siap') tersedia[x.part] = (tersedia[x.part] || 0) + x.n;
      const akun = await semua('select id,nama,jabatan,peran,aktif from akun order by peran desc,id');
      const sert = Object.fromEntries((await semua('select status,count(*) n from sertifikat group by 1')).map(r => [r.status, r.n]));
      const jum = new Map((await semua('select sesi, count(*) n, count(selesai) s from percobaan group by sesi')).map(r => [r.sesi, r]));
      const t = jam(), N = await Promise.all(bank.map(x => x.penulis).concat(bank.map(x => x.penelaah)).map(nama)), nb = bank.length;
      const sk = await semua('select * from skema');
      const kegiatan = boleh(u, 'audit') ? await semua('select jam,aktor,aksi,data from audit order by no desc limit 12') : [];
      const sin = await atur('sinkron');
      if (G?.sheet && (!sin || t - sin.jam > 15 * 60e3)) sinkronNanti('berkala');
      return { saya: { id: u.id, nama: u.nama, peran: u.peran, jabatan: u.jabatan, kuasa: kuasaPeran(u.peran) }, peranNama: PERAN, kuasaNama: KUASA, kuasaPeran: { super: kuasaPeran('super'), admin: kuasaPeran('admin') },
        bank: bank.map((x, i) => ({ ...x, audio: !!x.audio, penulisNama: N[i], penelaahNama: x.penelaah ? N[nb + i] : null })), tersedia, cetak: CETAK_BIRU_ITP,
        skema: await Promise.all(sk.map(async k => ({ ...k, isi: J(k.isi), pengusulNama: await nama(k.pengusul), pengesahNama: k.pengesah ? await nama(k.pengesah) : null }))),
        sesi: (await semua('select * from sesi order by mulai desc')).map(s => { const p = jum.get(s.id) || { n: 0, s: 0 }; return { ...s, kode: boleh(u, 'sesi.awas') ? s.kode : null, perangkat: J(s.perangkat), cetak: J(s.cetak), jumlah: p.n, selesaiN: p.s, keadaan: t < s.mulai ? 'akan' : t < s.tutup ? 'buka' : 'tutup' }; }),
        peserta: await semua('select nim,nama,prodi' + (boleh(u, 'peserta.kelola') ? ',kode' : '') + ' from peserta order by nim'),
        akun: boleh(u, 'akun') ? akun : akun.filter(a => a.aktif).map(({ id, nama, peran }) => ({ id, nama, peran })),
        sertifikat: sert, ttd: await ttd(), jamServer: t, mesin: await mesinKini(), suara: await atur('suara'), google: !!G, sinkron: sin,
        kegiatan: await Promise.all(kegiatan.map(async a => ({ ...a, aktorNama: await nama(a.aktor) }))) };
    },
    'GET /api/staf/bank': async (u, b, c) => {
      hanyaStaf(u, 'bank.lihat');
      const s = (await bankLengkap(null, null)).find(x => x.id === c.q.get('id')); tuntut(s, 404, 'Set tidak ditemukan.');
      const f = s.audio ? await satu('select id,mime,ukuran,asal,drive,jam from berkas where id=?', s.audio) : null;
      const rw = await semua("select jam,aktor,aksi,data from audit where aksi like 'bank-%' and data like ? order by no desc limit 20", `%"${s.id}"%`);
      return { ...s, audioInfo: f, penulisNama: await nama(s.penulis), penelaahNama: s.penelaah ? await nama(s.penelaah) : null, riwayat: await Promise.all(rw.map(async a => ({ ...a, aktorNama: await nama(a.aktor), data: J(a.data) }))) };
    },
    'POST /api/staf/bank': async (u, b) => {
      hanyaStaf(u, 'bank.tulis');
      const parts = { L: ['A', 'B', 'C'], S: ['S1', 'S2'], R: ['R'] };
      tuntut(parts[b.bagian]?.includes(b.part) && ['ujian', 'latihan'].includes(b.kolam) && String(b.judul || '').trim(), 400, 'Bagian, part, kolam, dan judul wajib benar.');
      tuntut(Array.isArray(b.butir) && b.butir.length >= 1 && b.butir.length <= 15, 400, 'Satu set berisi 1 sampai 15 soal.');
      tuntut(b.butir.every(q => String(q.teks || '').trim() && Array.isArray(q.opsi) && q.opsi.length === 4 && q.opsi.every(o => String(o).trim()) && new Set(q.opsi.map(o => String(o).trim())).size === 4 && Number.isInteger(q.kunci) && q.kunci >= 0 && q.kunci < 4 && String(q.terampil || '').trim()), 400, 'Tiap soal perlu teks, empat pilihan berbeda, satu kunci, dan keterampilan.');
      tuntut(String(b.asal || '').trim().length >= 3, 400, 'Asal soal wajib dicatat, misalnya "tulisan sendiri".');
      tuntut(String(b.stimulus || '').length <= 20000 && b.butir.every(q => String(q.teks).length <= 2000 && String(q.bahas || '').length <= 2000), 400, 'Teks terlalu panjang.');
      let sid = b.id ? String(b.id) : null;
      if (sid) { const s = await satu('select * from bank where id=?', sid); tuntut(s && ['draf', 'revisi'].includes(s.status), 409, 'Hanya draf atau set yang dikembalikan yang dapat diubah.'); tuntut(s.penulis === u.id || boleh(u, 'bank.telaah'), 403, 'Hanya penulisnya atau super admin yang dapat mengubah set ini.'); }
      const q = [];
      if (sid) { q.push(['delete from butir where bank=?', sid], ["update bank set bagian=?,part=?,kolam=?,judul=?,stimulus=?,status='draf',ubah=? where id=?", b.bagian, b.part, b.kolam, String(b.judul).trim(), String(b.stimulus || ''), jam(), sid]); }
      else { sid = id('s'); q.push(['insert into bank values(?,?,?,?,?,?,?,?,?,null,null,?)', sid, b.bagian, b.part, b.kolam, String(b.judul).trim(), String(b.stimulus || ''), null, 'draf', u.id, jam()]); }
      b.butir.forEach((x, i) => q.push(['insert into butir values(?,?,?,?,?,?,?,?,?)', sid + '-' + (i + 1), sid, i + 1, String(x.teks), JSON.stringify(x.opsi.map(String)), x.kunci, String(x.terampil).trim(), Math.max(1, Math.min(5, +x.jenjang || 2)), String(x.bahas || '')]));
      await tulis(q, u.id, b.id ? 'bank-ubah' : 'bank-tulis', { id: sid, asal: String(b.asal) });
      sinkronNanti('bank');
      return { id: sid, saran: b.bagian === 'L' ? periksaNaskah(b.part, urai(b.stimulus)) : [] };
    },
    'POST /api/staf/telaah': async (u, b) => {
      hanyaStaf(u, 'bank.telaah');
      const s = await satu('select * from bank where id=?', String(b.id)); tuntut(s?.status === 'draf', 409, 'Hanya draf yang dapat ditelaah.');
      tuntut(s.penulis !== u.id, 403, 'Set tulisan sendiri harus ditelaah orang lain.');
      tuntut(['siap', 'tolak', 'revisi'].includes(b.putusan), 400, 'Putusan tidak dikenal.');
      tuntut(b.putusan === 'siap' || String(b.catatan || '').trim().length >= 5, 400, 'Tulis catatan untuk penulis (minimal lima huruf).');
      tuntut(b.putusan !== 'siap' || s.bagian !== 'L' || s.audio, 409, 'Set listening belum punya audio.');
      const cek = b.cek && typeof b.cek === 'object' ? b.cek : {};
      await tulis([['update bank set status=?, penelaah=?, catatan=?, ubah=? where id=?', b.putusan, u.id, String(b.catatan || '').slice(0, 1000), jam(), s.id]], u.id, 'bank-' + b.putusan, { id: s.id, catatan: String(b.catatan || ''), cek });
      sinkronNanti('telaah'); return { ok: true };
    },
    'POST /api/staf/audio': async (u, b) => {
      hanyaStaf(u, 'bank.tulis');
      const s = await satu('select * from bank where id=?', String(b.id)); tuntut(['draf', 'revisi'].includes(s?.status) && s.bagian === 'L', 409, 'Audio hanya untuk draf listening.');
      const d = Buffer.from(String(b.data || ''), 'base64'), wav = d.subarray(0, 4).toString() === 'RIFF', mp3 = d.subarray(0, 3).toString() === 'ID3' || (d[0] === 0xff && (d[1] & 0xe0) === 0xe0);
      tuntut((wav || mp3) && d.length < BATAS_UNGGAH, 400, `Audio harus WAV atau MP3 di bawah ${Math.round(BATAS_UNGGAH / 1e6 * 10) / 10} MB.`);
      await simpanAudio(s.id, d, wav ? 'audio/wav' : 'audio/mpeg', String(b.asal || 'unggahan tim').slice(0, 120), u.id); return { ok: true };
    },
    // naskah -> audio dengan mesin suara; disimpan ke set dan diarsipkan ke Drive
    'POST /api/staf/audio/buat': async (u, b) => {
      hanyaStaf(u, 'bank.tulis'); const mesin = await mesinKini(); tuntut(mesin !== 'piper', 409, 'Mesin Piper berjalan di peramban; muat ulang halaman.');
      const s = (await bankLengkap(null, null)).find(x => x.id === String(b.id)); tuntut(['draf', 'revisi'].includes(s?.status) && s.bagian === 'L', 409, 'Audio hanya untuk draf listening.');
      tuntut(s.penulis === u.id || boleh(u, 'bank.telaah'), 403, 'Hanya penulisnya atau super admin yang dapat membuat audio set ini.');
      tuntut(urai(s.stimulus).length, 400, 'Tulis naskah dulu, satu giliran per baris, misalnya "Man: ...".');
      let a; try { a = await buatAudio({ naskah: s.stimulus, soal: s.butir.map(q => q.teks), mesin, g: G, suara: await atur('suara') }); } catch (e) { throw new Galat(502, 'Mesin suara gagal: ' + e.message); }
      tuntut(a.data.length < 4.2e6 || !env.VERCEL, 413, 'Audio terlalu panjang. Pecah naskah menjadi beberapa set.');
      await simpanAudio(s.id, a.data, a.mime, 'suara buatan: ' + a.mesin, u.id);
      return { ok: true, mesin: a.mesin, karakter: a.karakter, ukuran: a.data.length, saran: periksaNaskah(s.part, urai(s.stimulus)) };
    },
    // Piper: server menyusun urutan siaran, peramban penulis membuat suaranya lalu mengunggah lewat POST /api/staf/audio
    'POST /api/staf/audio/siaran': async (u, b) => {
      hanyaStaf(u, 'bank.tulis'); const sv = await atur('suara');
      let naskah, soal;
      if (b.id) {
        const s = (await bankLengkap(null, null)).find(x => x.id === String(b.id)); tuntut(['draf', 'revisi'].includes(s?.status) && s.bagian === 'L', 409, 'Audio hanya untuk draf listening.');
        tuntut(s.penulis === u.id || boleh(u, 'bank.telaah'), 403, 'Hanya penulisnya atau super admin yang dapat membuat audio set ini.');
        naskah = s.stimulus; soal = s.butir.map(q => q.teks);
      } else { naskah = String(b.naskah || '').slice(0, 3000); soal = (Array.isArray(b.soal) ? b.soal : []).slice(0, 15).map(x => String(x).slice(0, 400)); }
      const urutan = siaran(naskah, soal); tuntut(urutan.length, 400, 'Tulis naskah dulu, satu giliran per baris, misalnya "Man: ...".');
      const pilih = sv.mesin === 'piper' ? { pria: sv.pria, wanita: sv.wanita, narator: sv.narator } : { pria: SUARA_AWAL.pria, wanita: SUARA_AWAL.wanita, narator: SUARA_AWAL.narator };
      return { urutan, pilih, laju: sv.laju || 0.92, asal: `Piper (${[...new Set(Object.values(pilih))].map(x => x.split('-')[1]).join(', ')})` };
    },
    // dengar dulu tanpa menyimpan (Google atau Windows)
    'POST /api/staf/audio/coba': async (u, b) => {
      hanyaStaf(u, 'bank.tulis'); const mesin = await mesinKini(); tuntut(mesin !== 'piper', 409, 'Mesin Piper berjalan di peramban; muat ulang halaman.');
      const naskah = String(b.naskah || '').slice(0, 3000), soal = (Array.isArray(b.soal) ? b.soal : []).slice(0, 15).map(x => String(x).slice(0, 400));
      tuntut(urai(naskah).length, 400, 'Tulis naskah dulu, satu giliran per baris, misalnya "Man: ...".');
      let a; try { a = await buatAudio({ naskah, soal, mesin, g: G, suara: await atur('suara') }); } catch (e) { throw new Galat(502, 'Mesin suara gagal: ' + e.message); }
      return { biner: a.data, mime: a.mime };
    },
    'POST /api/staf/naskah/periksa': async (u, b) => { hanyaStaf(u, 'bank.lihat'); const g = urai(b.naskah); return { giliran: g, saran: periksaNaskah(b.part, g) }; },
    'POST /api/staf/skema': async (u, b) => {
      hanyaStaf(u, 'skema.usul');
      const g = periksaSkema(b.isi); tuntut(!g.length, 400, g.join(' ')); tuntut(String(b.nama || '').trim(), 400, 'Nama skema wajib.');
      const k = id('k'); await tulis([['insert into skema values(?,?,?,?,?,null)', k, String(b.nama).trim(), JSON.stringify(b.isi), 'usul', u.id]], u.id, 'skema-usul', { id: k, isi: b.isi }); return { id: k };
    },
    'POST /api/staf/skema/sah': async (u, b) => {
      hanyaStaf(u, 'skema.sah');
      const k = await satu('select * from skema where id=?', String(b.id)); tuntut(k?.status === 'usul', 409, 'Skema tidak dalam status usulan.');
      tuntut(k.pengusul !== u.id, 403, 'Skema usulan sendiri harus disahkan orang lain.');
      await tulis([["update skema set status='disahkan', pengesah=? where id=? and status='usul'", u.id, k.id]], u.id, 'skema-sah', { id: k.id }); return { ok: true };
    },
    'POST /api/staf/sesi': async (u, b) => {
      hanyaStaf(u, 'sesi.kelola');
      tuntut(TUJUAN.includes(b.tujuan) && String(b.nama || '').trim(), 400, 'Nama dan tujuan wajib.');
      const k = await satu('select * from skema where id=?', String(b.skema)); tuntut(k, 400, 'Pilih skema.');
      const pr = (Array.isArray(b.perangkat) ? b.perangkat : []).filter(x => PERANGKAT.includes(x)); tuntut(pr.length, 400, 'Pilih sedikitnya satu perangkat.');
      tuntut(Number.isFinite(b.mulai) && Number.isFinite(b.tutup) && b.tutup > b.mulai, 400, 'Jadwal tidak sah.');
      const ser = b.tujuan === 'sertifikat' || b.serentak ? 1 : 0, awas = b.tujuan === 'sertifikat' || b.awas ? 1 : 0;
      tuntut(b.tujuan !== 'sertifikat' || k.status === 'disahkan', 409, 'Sesi sertifikat memerlukan skema yang sudah disahkan.');
      tuntut(b.tutup - b.mulai >= 115 * 60000, 400, 'Jendela sesi minimal 115 menit.');
      const f = rakit(CETAK_BIRU_ITP, await bankLengkap('ujian'), 'uji', 'uji'); tuntut(!f.kurang.length, 409, 'Bank soal belum cukup untuk 50/40/50. ' + f.kurang.join('; '));
      const s = id('e'); let kode; do kode = kodeAcak(6); while (await satu('select 1 from sesi where kode=?', kode));
      await tulis([['insert into sesi values(?,?,?,?,?,?,?,?,?,?,?,0)', s, String(b.nama).trim().slice(0, 120), b.tujuan, kode, b.mulai, b.tutup, ser, JSON.stringify(pr), awas, k.id, JSON.stringify(CETAK_BIRU_ITP)]], u.id, 'sesi-buat', { id: s, tujuan: b.tujuan, perangkat: pr }); return { id: s, kode };
    },
    'POST /api/staf/peserta': async (u, b) => {
      hanyaStaf(u, 'peserta.kelola');
      const baris = String(b.csv || '').split(/\r?\n/).map(x => x.split(/[;,\t]/).map(y => y.trim())).filter(x => x[0] && x[0].toLowerCase() !== 'nim');
      return imporPeserta(u, baris);
    },
    // Pembersih uji beban: hanya peserta ber-NIM "UJI-" dan sesi bernama "[UJI BEBAN]". Rantai audit tidak disentuh.
    'POST /api/staf/uji/bersihkan': async u => {
      hanyaStaf(u, 'akun');
      const ses = (await semua("select id from sesi where nama like '[UJI BEBAN]%'")).map(r => r.id), sj = JSON.stringify(ses);
      const per = "(select id from percobaan where sesi in (select value from json_each(?1)) or nim like 'UJI-%')";
      const n = await satu(`select (select count(*) from peserta where nim like 'UJI-%') peserta, (${per.slice(1, -1).replace('select id', 'select count(*)')}) percobaan`, sj);
      await tulis([[`delete from jawab where percobaan in ${per}`, sj], [`delete from putar where percobaan in ${per}`, sj], [`delete from peristiwa where percobaan in ${per}`, sj],
        [`delete from sertifikat where percobaan in ${per}`, sj], [`delete from percobaan where id in ${per}`, sj], ["delete from latih where nim like 'UJI-%'"],
        ["delete from peserta where nim like 'UJI-%'"], ['delete from sesi where id in (select value from json_each(?1))', sj]], u.id, 'uji-bersihkan', { sesi: ses.length, peserta: n.peserta, percobaan: n.percobaan });
      sinkronNanti('peserta'); return { sesi: ses.length, peserta: n.peserta, percobaan: n.percobaan };
    },
    'POST /api/staf/peserta/sheets': async u => {
      hanyaStaf(u, 'peserta.kelola'); tuntut(G?.sheet, 409, 'Google Sheets belum diatur.');
      let v;
      try { if (await G.tabMasukan(TAB_IMPOR, JUDUL_IMPOR)) throw new Galat(409, `Tab "${TAB_IMPOR}" baru saja dibuat di spreadsheet. Isi NIM, Nama, Prodi mulai baris 2, lalu tekan Ambil lagi.`); v = await G.bacaTab(TAB_IMPOR); }
      catch (e) { if (e instanceof Galat) throw e; throw new Galat(502, `Tab "${TAB_IMPOR}" tidak terbaca: ` + jelaskanGoogle(e, 'sheet')); }
      const baris = v.map(r => r.map(x => String(x ?? '').trim())).filter(x => x[0] && x[0].toLowerCase() !== 'nim');
      tuntut(baris.length, 400, `Tab "${TAB_IMPOR}" masih kosong. Isi NIM, Nama, Prodi mulai baris 2.`);
      const salah = baris.map((x, i) => [x, i]).filter(([x]) => !/^[\w.-]{3,20}$/.test(x[0]) || !x[1]).slice(0, 5);
      tuntut(!salah.length, 400, 'Baris belum benar (NIM 3-20 huruf/angka, Nama wajib): ' + salah.map(([x]) => x[0] || '(kosong)').join(', ') + '. Tidak ada yang diambil.');
      return imporPeserta(u, baris);
    },
    'GET /api/staf/pantau': async (u, b, c) => {
      hanyaStaf(u, 'sesi.awas');
      const s = await satu('select * from sesi where id=?', c.q.get('id')); tuntut(s, 404, 'Sesi tidak ditemukan.');
      for (const p of await semua('select * from percobaan where sesi=? and selesai is null', s.id)) await rampung(p);
      const lihatHasil = boleh(u, 'sertifikat.usul') || s.tujuan !== 'sertifikat', t = jam();
      // agregat sekali jalan, bukan enam kueri per peserta
      const [P, jw, ev, ct, sr, terdaftar, kejadian] = await Promise.all([
        semua('select p.*,m.nama,m.prodi from percobaan p join peserta m on m.nim=p.nim where sesi=? order by p.nim', s.id),
        semua('select j.percobaan, count(*) n, max(j.jam) t from jawab j join percobaan p on p.id=j.percobaan where p.sesi=? group by 1', s.id),
        semua("select e.percobaan, sum(e.jenis='keluar') k, max(case when e.jenis='keluar' then e.jam end) tk, max(case when e.jenis in ('kembali','buka') then e.jam end) tb from peristiwa e join percobaan p on p.id=e.percobaan where p.sesi=? and e.jenis in ('keluar','kembali','buka') group by 1", s.id),
        semua("select e.percobaan, e.jam, e.ket from peristiwa e join percobaan p on p.id=e.percobaan where p.sesi=? and e.jenis='catatan-berat'", s.id),
        semua('select c.percobaan, c.nomor, c.status from sertifikat c join percobaan p on p.id=c.percobaan where p.sesi=?', s.id),
        satu('select count(*) n from peserta'),
        semua("select e.jam,e.jenis,e.ket,m.nama,p.nim from peristiwa e join percobaan p on p.id=e.percobaan join peserta m on m.nim=p.nim where p.sesi=? and e.jenis in ('buka','keluar','kembali','catatan-berat','luring') order by e.jam desc limit 40", s.id)]);
      const JW = new Map(jw.map(x => [x.percobaan, x])), EV = new Map(ev.map(x => [x.percobaan, x])), SR = new Map(sr.map(x => [x.percobaan, x])), CT = new Map();
      for (const x of ct) { if (!CT.has(x.percobaan)) CT.set(x.percobaan, []); CT.get(x.percobaan).push({ jam: x.jam, ket: x.ket }); }
      const daftar = await Promise.all(P.map(async p => {
        const jd = jad(p), n = J(p.form).blok.reduce((a, x) => a + x.sets.reduce((c, y) => c + y.butir.length, 0), 0), e = EV.get(p.id) || {}, cat = CT.get(p.id) || [], kini = jd.find(x => t >= x.buka && t < x.tutup);
        return { id: p.id, nim: p.nim, nama: p.nama, prodi: p.prodi, perangkat: p.perangkat, mulai: p.mulai, selesai: p.selesai, blok: kini?.bagian || null, sisa: Math.max(0, (kini?.tutup || t) - t),
          terjawab: JW.get(p.id)?.n || 0, n, terakhir: JW.get(p.id)?.t || null, keluar: e.k || 0, diLuar: !!e.tk && (!e.tb || e.tk > e.tb),
          catatan: cat, tambahan: J(p.tambahan), hasil: p.hasil && lihatHasil ? J(p.hasil) : null,
          halangan: await halangan(p, s, cat.some(x => !String(x.ket).startsWith('selesai:'))), sertifikat: SR.get(p.id) ? { nomor: SR.get(p.id).nomor, status: SR.get(p.id).status } : null };
      }));
      return { sesi: { ...s, perangkat: J(s.perangkat), kode: s.kode }, ruang: s.awas ? ruangKini(s.id) : null, daftar, jamServer: t, terdaftar: terdaftar.n, kejadian };
    },
    'GET /api/staf/ruang': async (u, b, c) => { hanyaStaf(u, 'sesi.awas'); const s = await satu('select id,awas from sesi where id=?', c.q.get('id')); tuntut(s?.awas, 404, 'Sesi tanpa kode ruang.'); return ruangKini(s.id); },
    'POST /api/staf/tambah': async (u, b) => {
      hanyaStaf(u, 'sesi.awas');
      let p = await satu('select * from percobaan where id=?', String(b.id)); tuntut(p, 404, 'Peserta tidak ditemukan.'); p = await rampung(p); tuntut(!p.selesai, 409, 'Ujian sudah selesai.');
      tuntut(['L', 'S', 'R'].includes(b.bagian) && Number.isInteger(b.menit) && b.menit > 0 && b.menit <= 60 && String(b.alasan || '').trim().length >= 5, 400, 'Bagian, menit (1-60), dan alasan wajib.');
      const x = jad(p).find(y => y.bagian === b.bagian); tuntut(jam() < x.tutup, 409, 'Bagian itu sudah ditutup.');
      const a = J(p.tambahan); a[b.bagian] = (a[b.bagian] || 0) + b.menit;
      await tulis([['update percobaan set tambahan=? where id=?', JSON.stringify(a), p.id]], u.id, 'tambah-waktu', { id: p.id, bagian: b.bagian, menit: b.menit, alasan: String(b.alasan).slice(0, 200) }); return { ok: true };
    },
    'POST /api/staf/lepas': async (u, b) => {
      hanyaStaf(u, 'sesi.awas'); tuntut(String(b.alasan || '').trim().length >= 5, 400, 'Alasan wajib.');
      const p = await satu('select * from percobaan where id=?', String(b.id)); tuntut(p && !p.selesai, 409, 'Ujian sudah selesai.');
      await tulis([["update percobaan set token='lepas' where id=?", p.id]], u.id, 'pindah-perangkat', { id: p.id, alasan: String(b.alasan).slice(0, 200) }); return { ok: true };
    },
    'POST /api/staf/catat': async (u, b) => {
      hanyaStaf(u, b.selesai ? 'catatan.selesai' : 'sesi.awas');
      const p = await satu('select id from percobaan where id=?', String(b.id)), ket = String(b.ket || '').trim().slice(0, 300); tuntut(p && ket.length >= 5, 400, 'Catatan minimal lima huruf.');
      const q = b.selesai ? ["update peristiwa set ket='selesai: '||ket where percobaan=? and jenis='catatan-berat' and ket not like 'selesai:%'", p.id]
        : (tuntut(!ket.startsWith('selesai:'), 400, 'Tulis kejadiannya.'), ['insert into peristiwa values(?,?,?,?)', p.id, jam(), 'catatan-berat', ket]);
      await tulis([q], u.id, b.selesai ? 'catatan-selesai' : 'catatan-berat', { id: p.id, ket }); return { ok: true };
    },
    'POST /api/staf/sertifikat/usul': async (u, b) => {
      hanyaStaf(u, 'sertifikat.usul');
      const p = await satu('select * from percobaan where id=?', String(b.id)); tuntut(p, 404, 'Hasil tidak ditemukan.');
      const g = await halangan(p); tuntut(!g.length, 409, g.join(' '));
      tuntut(!await satu('select 1 from sertifikat where percobaan=?', p.id), 409, 'Sertifikat sudah diusulkan.');
      const th = new Date(jam()).getFullYear(), nomor = `KT-${th}-${kodeAcak(8)}`, m = await satu('select * from peserta where nim=?', p.nim), s = await satu('select * from sesi where id=?', p.sesi), h = J(p.hasil), k = J(p.skema);
      const isi = JSON.stringify({ nomor, nim: m.nim, nama: m.nama, prodi: m.prodi, sesi: s.nama, tanggal: p.selesai, total: h.total, galat: h.galat, level: h.level, bagian: h.bagian, skema: k.nama, jenis: k.jenis, perangkat: p.perangkat });
      await tulis([['insert into sertifikat values(?,?,?,?,null,?,?,?,null)', nomor, p.id, 'usul', u.id, isi, sha(isi), jam()]], u.id, 'sertifikat-usul', { nomor }); return { nomor };
    },
    'POST /api/staf/sertifikat/putus': async (u, b) => {
      hanyaStaf(u, 'sertifikat.terbit');
      const c = await satu('select * from sertifikat where nomor=?', String(b.nomor)), ke = b.putusan; tuntut(c, 404, 'Nomor tidak ditemukan.');
      tuntut((c.status === 'usul' && ['terbit', 'tolak'].includes(ke)) || (c.status === 'terbit' && ke === 'cabut'), 409, 'Putusan tidak dapat diterapkan.');
      tuntut(c.pengusul !== u.id, 403, 'Usulan sendiri harus diputus orang lain.');
      tuntut(ke === 'terbit' || String(b.alasan || '').trim().length >= 5, 400, 'Alasan wajib.');
      let isi = c.isi, dasar = c.dasar;
      if (ke === 'terbit') {
        const g = await halangan(await satu('select * from percobaan where id=?', c.percobaan)); tuntut(!g.length, 409, g.join(' '));
        dasar = String(b.dasar || '').trim().slice(0, 120); tuntut(dasar.length >= 3, 400, 'Tulis nomor berita acara atau SK pengesahan dari Ketua Unit Bahasa dan Direktur.');
        isi = JSON.stringify({ ...J(c.isi), ttd: await ttd(), dasar, terbit: jam() }); // penanda tangan dibekukan saat terbit
      }
      await tulis([['update sertifikat set status=?, pengesah=?, isi=?, cap=?, dasar=? where nomor=? and status=?', ke, u.id, isi, sha(isi), dasar, c.nomor, c.status]], u.id, 'sertifikat-' + ke, { nomor: c.nomor, alasan: String(b.alasan || '').slice(0, 300), dasar: dasar || '' });
      sinkronNanti('sertifikat'); return { ok: true };
    },
    'GET /api/staf/sertifikat': async u => {
      hanyaStaf(u, 'sertifikat.usul'); await semuaRampung();
      const daftar = await Promise.all((await semua('select * from sertifikat order by jam desc')).map(async c => ({ ...c, isi: J(c.isi), pengusulNama: await nama(c.pengusul), pengesahNama: c.pengesah ? await nama(c.pengesah) : null })));
      const calon = await Promise.all((await semua("select p.*,m.nama,m.prodi,s.nama sesiNama from percobaan p join sesi s on s.id=p.sesi join peserta m on m.nim=p.nim where s.tujuan='sertifikat' and p.selesai is not null and not exists(select 1 from sertifikat c where c.percobaan=p.id) order by s.mulai desc,p.nim"))
        .map(async p => ({ id: p.id, nim: p.nim, nama: p.nama, prodi: p.prodi, sesi: p.sesiNama, hasil: p.hasil ? J(p.hasil) : null, halangan: await halangan(p) })));
      return { daftar, calon, ttd: await ttd() };
    },
    'GET /api/cek': async (u, b, c) => { // publik: NIM disamarkan
      const s = await satu('select * from sertifikat where nomor=?', String(c.q.get('nomor') || '').trim().toUpperCase().slice(0, 40)); tuntut(s && ['terbit', 'cabut'].includes(s.status), 404, 'Nomor sertifikat tidak ditemukan.');
      const i = J(s.isi); return { utuh: sha(s.isi) === s.cap, status: s.status, nomor: s.nomor, nama: i.nama, prodi: i.prodi, nim: i.nim.slice(0, 2) + '***' + i.nim.slice(-2), tanggal: i.tanggal, terbit: i.terbit, total: i.total, galat: i.galat, level: i.level, bagian: i.bagian, skema: i.skema, jenis: i.jenis, sesi: i.sesi, ttd: i.ttd, dasar: i.dasar };
    },
    'GET /api/staf/analitik': async u => {
      hanyaStaf(u, 'analitik'); await semuaRampung();
      const P = await semua('select p.*,m.prodi,s.tujuan from percobaan p join peserta m on m.nim=p.nim join sesi s on s.id=p.sesi where p.selesai is not null');
      const prodi = {}, level = {}, alat = {}, per = new Map();
      const kunci = new Map((await semua('select id,kunci,terampil,teks from butir')).map(x => [x.id, x]));
      const semuaJawab = new Map(); for (const r of await semua('select j.percobaan,j.butir,j.pilih from jawab j join percobaan p on p.id=j.percobaan where p.selesai is not null')) { if (!semuaJawab.has(r.percobaan)) semuaJawab.set(r.percobaan, new Map()); semuaJawab.get(r.percobaan).set(r.butir, r.pilih); }
      for (const p of P) {
        const h = J(p.hasil); if (h.level) level[h.level] = (level[h.level] || 0) + 1;
        const x = h.bagian, pct = (x.L.x + x.S.x + x.R.x) / (x.L.n + x.S.n + x.R.n); (alat[p.perangkat] ||= []).push(pct);
        for (const [k, [b, n]] of Object.entries(h.terampil)) { const y = (prodi[p.prodi || '-'] ||= {})[k] ||= [0, 0, 0]; y[0] += b; y[1] += n; y[2]++; }
        const pj = semuaJawab.get(p.id) || new Map();
        const qs = J(p.form).blok.flatMap(b => b.sets.flatMap(s => s.butir.map(q => ({ id: q.id, benar: pj.get(q.id) === kunci.get(q.id)?.kunci ? 1 : 0 })))), tot = qs.reduce((a, q) => a + q.benar, 0);
        for (const q of qs) { if (!per.has(q.id)) per.set(q.id, []); per.get(q.id).push({ benar: q.benar, sisa: (tot - q.benar) / Math.max(1, qs.length - 1) }); }
      }
      // kelompok di bawah 10 orang tidak pernah keluar dari server
      for (const t of Object.values(prodi)) for (const k of Object.keys(t)) if (t[k][2] < 10) delete t[k];
      return { n: P.length, level: P.length < 10 ? {} : level, prodi, alat: Object.entries(alat).map(([k, a]) => ({ k, n: a.length, rata: a.length < 10 ? null : a.reduce((x, y) => x + y, 0) / a.length })),
        butir: [...per].filter(([i]) => kunci.has(i)).map(([i, b]) => ({ id: i, terampil: kunci.get(i).terampil, teks: kunci.get(i).teks, ...analisisButir(b) })).sort((a, z) => (a.r ?? 9) - (z.r ?? 9)) };
    },
    'GET /api/staf/audit': async u => {
      hanyaStaf(u, 'audit'); const a = await semua('select * from audit order by no'); let l = '', utuh = true;
      for (const x of a) { if (x.lalu !== l || x.cap !== sha([x.jam, x.aktor, x.aksi, x.data, x.lalu].join('|'))) utuh = false; l = x.cap; }
      return { utuh, n: a.length, akhir: await Promise.all(a.slice(-80).reverse().map(async x => ({ ...x, aktorNama: await nama(x.aktor) }))) };
    },
    // ---- akun, penanda tangan, integrasi (super admin)
    'POST /api/staf/akun': async (u, b) => {
      hanyaStaf(u, 'akun'); namaAkun = null;
      const i = String(b.id || '').trim().toLowerCase(); tuntut(/^[a-z0-9._-]{3,24}$/.test(i), 400, 'Nama pengguna 3-24 huruf kecil, angka, titik, atau garis.');
      tuntut(String(b.nama || '').trim().length >= 3 && PERAN[b.peran], 400, 'Nama dan peran wajib.');
      tuntut(!await satu('select 1 from akun where id=?', i), 409, 'Nama pengguna sudah dipakai.');
      const kode = kodeAcak(10); await tulis([['insert into akun values(?,?,?,?,?,1,?)', i, String(b.nama).trim().slice(0, 80), String(b.jabatan || '').trim().slice(0, 80), b.peran, kode, jam()]], u.id, 'akun-buat', { id: i, peran: b.peran }); return { id: i, kode };
    },
    'POST /api/staf/akun/ubah': async (u, b) => {
      hanyaStaf(u, 'akun');
      const a = await satu('select * from akun where id=?', String(b.id)); tuntut(a, 404, 'Akun tidak ditemukan.');
      const peran = PERAN[b.peran] ? b.peran : a.peran, aktif = b.aktif == null ? a.aktif : b.aktif ? 1 : 0;
      tuntut(a.id !== u.id || (aktif && peran === 'super'), 409, 'Anda tidak dapat menonaktifkan atau menurunkan akun sendiri.');
      const sisa = (await satu("select count(*) n from akun where peran='super' and aktif=1 and id<>?", a.id)).n + (peran === 'super' && aktif ? 1 : 0);
      tuntut(sisa >= 2, 409, 'Harus tetap ada dua super admin aktif, sebab skema dan sertifikat diputus oleh orang kedua.');
      const kode = b.kodeBaru ? kodeAcak(10) : null; // kode baru = semua token lama akun ini gugur
      await tulis([['update akun set peran=?, aktif=?, kode=coalesce(?,kode) where id=?', peran, aktif, kode, a.id]], u.id, 'akun-ubah', { id: a.id, peran, aktif, kodeBaru: !!b.kodeBaru });
      return { ok: true, kode };
    },
    'POST /api/staf/ttd': async (u, b) => {
      hanyaStaf(u, 'akun');
      const x = {}; for (const k of ['ketua', 'direktur']) { const v = b[k] || {}; tuntut(String(v.nama || '').trim().length >= 3 && String(v.jabatan || '').trim(), 400, 'Nama dan jabatan penanda tangan wajib.'); x[k] = { nama: String(v.nama).trim().slice(0, 100), jabatan: String(v.jabatan).trim().slice(0, 120), nip: String(v.nip || '').trim().slice(0, 30) }; }
      await tulis([["update atur set v=? where k='ttd'", JSON.stringify(x)]], u.id, 'ttd-ubah', x); return { ok: true };
    },
    'GET /api/staf/integrasi': async u => {
      hanyaStaf(u);
      return { google: !!G, galat: galatG, email: G?.email || null, proyek: G?.proyek || null, sheet: G?.sheet ? `https://docs.google.com/spreadsheets/d/${G.sheet}` : null, folder: G?.folder ? `https://drive.google.com/drive/folders/${G.folder}` : null,
        mesin: await mesinKini(), tersedia, piper: PIPER, suara: await atur('suara'), sinkron: await atur('sinkron'), basis: jauh ? 'Turso' : 'SQLite lokal', vercel: !!env.VERCEL };
    },
    // Galat izin Google diterjemahkan menjadi langkah yang bisa dikerjakan pengelola
    'POST /api/staf/integrasi/uji': async u => {
      hanyaStaf(u, 'akun'); tuntut(G, 409, 'Akun layanan Google belum diatur (GOOGLE_SA_JSON).');
      const hasil = {};
      const uji = async (k, f) => { try { hasil[k] = { ok: true, ket: await f() }; } catch (e) { hasil[k] = { ok: false, ket: jelaskanGoogle(e, k) }; } };
      await uji('suara', async () => { const s = await atur('suara'); if (await mesinKini() !== 'google') return 'Memakai Piper di peramban; Google Text-to-Speech tidak dipakai.'; const d = await G.ucap('<speak>Ready.</speak>', s.pria, s.laju); return `${Math.round(d.length / 1024)} KB dari ${s.pria}`; });
      await uji('sheet', async () => { tuntut(G.sheet, 409, 'GOOGLE_SHEET_ID kosong.'); const j = await G.panggil(`https://sheets.googleapis.com/v4/spreadsheets/${G.sheet}?fields=properties.title`); return j.properties.title; });
      await uji('drive', async () => { tuntut(G.folder, 409, 'GOOGLE_DRIVE_FOLDER kosong.'); const f = await G.infoFolder(); tuntut(f.driveId, 409, `Folder "${f.name}" bukan di Shared Drive; akun layanan tidak dapat menyimpan berkas di My Drive.`); return f.name; });
      return hasil;
    },
    'POST /api/staf/integrasi/sinkron': async u => { hanyaStaf(u, 'peserta.kelola'); return sinkron('manual oleh ' + u.id); },
    'POST /api/staf/integrasi/suara': async (u, b) => {
      hanyaStaf(u, 'akun');
      const m = String(b.mesin || 'piper'), laju = Number(b.laju); tuntut(tersedia.includes(m), 400, 'Mesin suara tidak tersedia.');
      const semuaPiper = [...PIPER.pria, ...PIPER.wanita];
      const v = m === 'piper' ? (x => semuaPiper.includes(String(x)) ? String(x) : null) : (x => /^[a-z]{2}-[A-Z]{2}-[\w-]{2,40}$/.test(String(x || '')) ? String(x) : null);
      const d = m === 'piper' ? SUARA_AWAL : GOOGLE_AWAL, pria = b.pria ? v(b.pria) : d.pria, wanita = b.wanita ? v(b.wanita) : d.wanita, narator = b.narator ? v(b.narator) : d.narator;
      tuntut(pria && wanita && narator && laju >= .6 && laju <= 1.2, 400, 'Pilihan suara atau laju (0,6–1,2) tidak sah.');
      const x = { mesin: m, pria, wanita, narator, laju };
      await tulis([['update atur set v=? where k=?', JSON.stringify(x), 'suara']], u.id, 'suara-ubah', x); return { ok: true };
    },
  };

  async function imporPeserta(u, baris) {
    tuntut(baris.length && baris.length <= 2000 && baris.every(x => /^[\w.-]{3,20}$/.test(x[0]) && x[1]), 400, 'Format tiap baris: NIM, Nama, Prodi.');
    const ada = new Set((await semua('select nim from peserta where nim in (select value from json_each(?))', JSON.stringify(baris.map(x => x[0])))).map(r => r.nim));
    await tulis(baris.map(x => ['insert into peserta values(?,?,?,?) on conflict do update set nama=excluded.nama, prodi=excluded.prodi', x[0], x[1].slice(0, 100), (x[2] || '').slice(0, 100), kodeAcak(8)]), u.id, 'peserta-impor', { n: baris.length });
    sinkronNanti('peserta');
    return { n: baris.length, baru: baris.filter(x => !ada.has(x[0])).length };
  }

  // ---- satu penangan untuk server lokal dan fungsi Vercel
  const JENIS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.mjs': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
  const BATAS_BADAN = env.VERCEL ? 4.4e6 : 17e6;
  async function urus(q, r) {
    const url = new URL(q.url, 'http://x');
    const balas = (s, o) => { r.writeHead(s, { ...KEPALA, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); r.end(JSON.stringify(o)); };
    try {
      const u = await siapa((q.headers.authorization || '').replace(/^Bearer /, ''));
      if (url.pathname.startsWith('/api/audio/')) { // staf: semua audio; mahasiswa: hanya audio latihan
        const sid = decodeURIComponent(url.pathname.slice(11)); tuntut(u, 401, 'Masuk dulu.');
        const b = await satu('select k.kolam,k.status,f.data,f.mime from bank k join berkas f on f.id=k.audio where k.id=?', sid); tuntut(b, 404, 'Audio tidak ada.');
        if (u.jenis === 'mhs') tuntut(b.kolam === 'latihan' && b.status === 'siap', 403, 'Audio ujian hanya diputar di ruang ujian.'); else hanyaStaf(u, 'bank.lihat');
        r.writeHead(200, { ...KEPALA, 'content-type': b.mime, 'cache-control': 'private, no-store', 'content-length': b.data.length }); return r.end(b.data);
      }
      if (url.pathname.startsWith('/api/')) {
        const f = R[q.method + ' ' + url.pathname]; tuntut(f, 404, 'Alamat tidak dikenal.');
        let badan = {};
        if (q.method === 'POST') {
          tuntut(/application\/json|text\/plain/.test(q.headers['content-type'] || 'text/plain'), 415, 'Kirim JSON.');
          const c = []; let n = 0; for await (const x of q) { n += x.length; tuntut(n < BATAS_BADAN, 413, 'Kiriman terlalu besar.'); c.push(x); }
          try { badan = J(Buffer.concat(c).toString() || '{}'); } catch { throw new Galat(400, 'JSON tidak terbaca.'); } tuntut(badan && typeof badan === 'object' && !Array.isArray(badan), 400, 'JSON tidak terbaca.');
        }
        const ip = String(q.headers['x-real-ip'] || q.headers['x-forwarded-for'] || '').split(',')[0].trim() || q.socket?.remoteAddress || '-';
        const hasil = await f(u, badan, { ip, q: url.searchParams, alat: String(q.headers['x-perangkat'] || '') });
        if (hasil?.biner) { r.writeHead(200, { ...KEPALA, 'content-type': hasil.mime, 'cache-control': 'private, no-store', 'content-length': hasil.biner.length, ...hasil.kepala }); return r.end(hasil.biner); }
        return balas(200, hasil);
      }
      const akar = path.join(DIR, 'public'), f = path.normalize(path.join(akar, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
      if (!f.startsWith(akar + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return balas(404, { galat: 'Tidak ditemukan.' });
      r.writeHead(200, { ...KEPALA, 'content-type': JENIS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(fs.readFileSync(f));
    } catch (e) { if (!(e instanceof Galat)) console.error(e); if (!r.headersSent) balas(e.s || 500, { galat: e.s ? e.message : 'Galat server. Coba lagi.' }); }
  }
  return { urus, server: http.createServer(urus), db, satu, semua, jalan, batch, tutup: () => db.tutup() };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = await buat(), port = +process.env.PORT || 5190, host = process.env.HOST || '127.0.0.1';
  const teks = ['Kode akses Ki-Tirta (jangan dibagikan, jangan di-commit)', '', 'PENGELOLA (nama pengguna: kode)', ...(await a.semua('select * from akun where aktif=1')).map(s => `  ${s.id} (${s.peran}, ${s.nama}): ${s.kode}`), '', 'MAHASISWA CONTOH (NIM: kode)', ...(await a.semua("select * from peserta where nim like 'CONTOH%'")).map(s => `  ${s.nim}: ${s.kode}`), '', 'SESI CONTOH', ...(await a.semua('select * from sesi where contoh=1')).map(s => `  ${s.nama}: ${s.kode}`)].join('\r\n');
  if (!process.env.TURSO_DATABASE_URL) fs.writeFileSync(path.join(DIR, 'data', 'KODE-AKSES.txt'), teks);
  a.server.listen(port, host, () => console.log(`Ki-Tirta: http://${host}:${port}  (kode akses: data/KODE-AKSES.txt)`));
}
