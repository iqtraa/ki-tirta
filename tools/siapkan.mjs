// Menyiapkan basis data Turso untuk versi online. Dijalankan SEKALI dari komputer ini:
//   PowerShell:  $env:TURSO_DATABASE_URL="libsql://..."; $env:TURSO_AUTH_TOKEN="..."; node tools/siapkan.mjs
//   Tambahkan --tanpa-contoh bila tidak ingin data contoh (soal, sesi, dan mahasiswa contoh).
// Kode akses awal ditulis ke data/KODE-AKSES-ONLINE.txt, tidak pernah dicetak ke layar.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buat } from '../server.mjs';

const akar = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
if (!process.env.TURSO_DATABASE_URL?.startsWith('libsql://')) { console.error('Isi TURSO_DATABASE_URL (libsql://...) dan TURSO_AUTH_TOKEN dulu.'); process.exit(1); }
const contoh = !process.argv.includes('--tanpa-contoh');
const a = await buat({ contoh });
const akun = await a.semua('select * from akun where aktif=1');
const mhs = await a.semua("select * from peserta where nim like 'CONTOH%'");
const sesi = await a.semua('select * from sesi where contoh=1');
const t = await a.satu('select (select count(*) from bank) bank, (select count(*) from berkas) audio, (select count(*) from peserta) peserta');
fs.mkdirSync(path.join(akar, 'data'), { recursive: true });
fs.writeFileSync(path.join(akar, 'data', 'KODE-AKSES-ONLINE.txt'), ['Kode akses Ki-Tirta ONLINE (rahasia; simpan di pengelola sandi, lalu hapus berkas ini)', '',
  'PENGELOLA (nama pengguna: kode)', ...akun.map(s => `  ${s.id} (${s.peran}, ${s.nama}): ${s.kode}`), '',
  'MAHASISWA CONTOH', ...mhs.map(s => `  ${s.nim}: ${s.kode}`), '', 'SESI CONTOH', ...sesi.map(s => `  ${s.nama}: ${s.kode}`)].join('\r\n'));
console.log(`Siap: ${t.bank} set soal, ${t.audio} audio, ${t.peserta} peserta. Kode akses: data/KODE-AKSES-ONLINE.txt`);
console.log('Langkah berikut: masuk sebagai sa1, ganti nama akun di menu Akun & peran, lalu buat kode baru untuk tiap akun.');
a.tutup();
