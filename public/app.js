import { $, $$, e, S, simpan, post, get, coba, isian, kabar, ik, MEREK, tgl, tglP, NB, hidupkan } from './inti.js';
import { renderSVG } from './assets/uqr.mjs';
import { halMhs } from './mhs.js';
import { halAdmin } from './admin.js';
const app = $('#app');

export function rute() {
  S.bersih?.(); S.bersih = null; const h = location.hash || '#/';
  document.querySelectorAll('dialog').forEach(d => d.remove()); // laci tidak ikut pindah halaman
  const jalur = h.split('/').slice(0, 3).join('/'); if (jalur !== rute.lalu) { scrollTo(0, 0); rute.lalu = jalur; }
  const c = h.match(/^#\/cek\/([\w-]+)/i); if (c) return coba(() => hlmCek(c[1]))();
  if (!S.diri) return hlmMasuk();
  if (S.diri.jenis === 'staf') { if (!h.startsWith('#/a/')) { location.replace('#/a/ringkasan'); return; } return coba(() => halAdmin(app, h))(); }
  if (h.startsWith('#/a/') || h === '#/masuk') { location.replace('#/'); return; }
  coba(() => halMhs(app, h))();
}
addEventListener('hashchange', rute);

// ---------- masuk
// Sungai lima jenjang: dari Mata Air ke Samudra. Garisnya mengalir, stasiunnya menyala bergiliran.
const SUNGAI = `<svg class="sungai" viewBox="0 0 640 260" aria-hidden="true">
<defs><linearGradient id="gs" x1="0" x2="1"><stop offset="0" stop-color="#86B6C8" stop-opacity=".25"/><stop offset="1" stop-color="#E9C77B" stop-opacity=".9"/></linearGradient></defs>
${[0, 1, 2, 3].map(i => `<path d="M-20 ${200 - i * 34}C120 ${150 - i * 30} 230 ${250 - i * 34} 360 ${180 - i * 30}S560 ${120 - i * 26} 680 ${90 - i * 24}" fill="none" stroke="#fff" stroke-opacity=".05" stroke-width="1"/>`).join('')}
<path id="alur" d="M16 214C96 214 104 172 176 166S262 196 320 150 418 96 478 96 560 60 624 40" fill="none" stroke="url(#gs)" stroke-width="10" stroke-linecap="round" opacity=".35"/>
<path d="M16 214C96 214 104 172 176 166S262 196 320 150 418 96 478 96 560 60 624 40" fill="none" stroke="#DCEBF0" stroke-width="2" stroke-dasharray="2 12" stroke-linecap="round" class="alir"/>
${[[16, 214, 'Mata Air'], [176, 166, 'Anak Sungai'], [320, 150, 'Sungai'], [478, 96, 'Muara'], [624, 40, 'Samudra']].map(([x, y, n], i) => `<g class="stasiun" style="--i:${i}"><circle cx="${x}" cy="${y}" r="13" class="halo"/><circle cx="${x}" cy="${y}" r="6.5" class="titik"/><text x="${x}" y="${y + (i % 2 ? -22 : 30)}" text-anchor="${i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}">${i + 1} · ${n}</text></g>`).join('')}
</svg>`;
function hlmMasuk() {
  const sbg = simpan.get('sbg') || 'mhs';
  app.innerHTML = `<main class="masuk">
  <section class="masuk-kiri">${MEREK}
    <div class="masuk-teks naik"><p class="eyebrow">${ik('ombak')} Kompetensi Inggris · Tes, Instruksi, Refleksi, Tingkat, Atestasi</p>
    <h1 class="display">Setiap mahasiswa mengalir dari mata air ke samudra.</h1>
    <p class="lead">Uji, petakan, latih, dan sertifikasi kemampuan bahasa Inggris berjenjang di Politeknik Industri Petrokimia Banten.</p></div>
    ${SUNGAI}
    <details class="filosofi"><summary>Mengapa Ki-Tirta?</summary><p>Dari Sultan Ageng Tirtayasa, Sultan Banten yang membangun saluran air ke sawah-sawah dan membuka pelabuhan Banten bagi pedagang berbagai bangsa. Ki-Tirta mengalirkan latihan menurut jenjang ke setiap mahasiswa, agar mereka siap berbahasa di dunia industri internasional.</p></details>
  </section>
  <section class="masuk-kanan"><div class="kartu-masuk naik" style="--i:1">
    <h2 class="h1">Masuk</h2><p class="m">Pilih cara masuk, lalu gunakan kode dari Unit Bahasa.</p>
    <div class="segmen" role="tablist"><button type="button" role="tab" data-sbg="mhs" aria-selected="${sbg === 'mhs'}">${ik('tanda')}Mahasiswa</button><button type="button" role="tab" data-sbg="staf" aria-selected="${sbg === 'staf'}">${ik('kunci')}Pengelola</button><i class="segmen-geser"></i></div>
    <form id="fm" class="tumpuk">
      <label class="ruas"><span id="ln">${sbg === 'mhs' ? 'NIM' : 'Nama pengguna'}</span><input class="in" name="id" id="nim" autocomplete="username" required autocapitalize="none" spellcheck="false"></label>
      <label class="ruas"><span>Kode akses</span><span class="sandi"><input class="in" name="kode" id="kode" type="password" autocomplete="current-password" required><button type="button" class="btn hantu ikon" id="intip" aria-label="Tampilkan kode">${ik('lihat')}</button></span></label>
      <button class="btn utama besar">${ik('panah')}Masuk</button>
    </form>
    <div class="pemisah"><span>atau</span></div>
    <form id="fc" class="cek-sert"><label class="ruas"><span>Periksa keaslian sertifikat</span><span class="gabung"><input class="in" name="nomor" id="nomor" placeholder="KT-2026-XXXXXXXX" required><button class="btn kedua">${ik('sertifikat')}Periksa</button></span></label></form>
    <p class="m kecil">Kode akses bersifat pribadi. Hubungi Unit Bahasa bila kode hilang.</p>
  </div></section></main>`;
  let jenis = sbg;
  const atur = j => { jenis = j; simpan.set('sbg', j); $$('[data-sbg]').forEach(b => b.setAttribute('aria-selected', b.dataset.sbg === j)); $('#ln').textContent = j === 'mhs' ? 'NIM' : 'Nama pengguna'; $('.segmen').dataset.p = j; };
  atur(jenis); $$('[data-sbg]').forEach(b => b.onclick = () => atur(b.dataset.sbg));
  $('#intip').onclick = () => { const k = $('#kode'); k.type = k.type === 'password' ? 'text' : 'password'; };
  $('#fm').onsubmit = coba(async () => {
    const d = isian($('#fm')), b = $('#fm button.utama'); b.disabled = true;
    try { S.diri = await post('/api/masuk', jenis === 'mhs' ? { nim: d.id, kode: d.kode } : { akun: d.id, kode: d.kode }); }
    catch (x) { b.disabled = false; $('.kartu-masuk').classList.remove('goyang'); void $('.kartu-masuk').offsetWidth; $('.kartu-masuk').classList.add('goyang'); throw x; }
    simpan.set('diri', S.diri); location.hash = S.diri.jenis === 'staf' ? '#/a/ringkasan' : '#/'; rute();
  });
  $('#fc').onsubmit = ev => { ev.preventDefault(); location.hash = '#/cek/' + encodeURIComponent(isian($('#fc')).nomor.trim()); };
  hidupkan(app);
}

// ---------- sertifikat publik
// Lembar A4 mendatar. Satu rona biru tua (tinta, isi, redup, garis) di atas kertas; logo satu-satunya warna lain.
// Semua ukuran memakai satuan lembar (--u = 1/1123 lebar), jadi tampilan layar dan cetak identik.
const PITA = (() => { const r = n => Math.round(n * 10) / 10; let s = '';
  for (let i = 0; i < 34; i++) { const t = i / 33; s += `<path d="M${r(690 + t * 120)} 820C${r(860 - t * 40)} ${r(640 - t * 260)} ${r(900 + t * 150)} ${r(330 + t * 120)} 1150 ${r(-30 + t * 260)}" stroke-opacity="${(0.10 + 0.22 * Math.sin(Math.PI * t)).toFixed(2)}"/>`; }
  for (let i = 0; i < 18; i++) { const t = i / 17; s += `<path d="M${r(930 + t * 60)} -20C${r(1000 - t * 30)} ${r(150 + t * 90)} ${r(1080 + t * 20)} ${r(240 - t * 60)} 1150 ${r(380 + t * 140)}" stroke-opacity="${(0.06 + 0.12 * Math.sin(Math.PI * t)).toFixed(2)}"/>`; }
  return s; })();
const tglEn = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
async function hlmCek(no) {
  let c; try { c = await get('/api/cek?nomor=' + encodeURIComponent(no)); }
  catch (x) { app.innerHTML = `<main class="cek-hal"><div class="kartu kecil-tengah naik">${ik('awas', 'besar bata')}<h1 class="h1">Sertifikat tidak ditemukan</h1><p>${e(x.message)}</p><a class="btn kedua" href="#/">${ik('kiri')}Kembali</a></div></main>`; return; }
  const sah = c.utuh && c.status === 'terbit', persen = c.jenis === 'persen', t = c.ttd || {}, tgl = tglEn(c.tanggal);
  const skor = (k, v, besar) => `<div class="st-sel${besar ? ' total' : ''}"><span class="st-lbl">${k}</span><b>${v}</b></div>`;
  const ttd = x => `<div class="st-ttd"><i></i><b>${e(x?.nama || '')}</b><span>${e(x?.jabatan || '')}</span>${x?.nip ? `<span>NIP ${e(x.nip)}</span>` : ''}</div>`;
  app.innerHTML = `<main class="cek-hal"><div class="cek-alat np"><a class="btn hantu" href="#/">${ik('kiri')}Kembali</a>
  <span class="status-sah ${sah ? 'ok' : 'x'}">${ik(sah ? 'audit' : 'awas')}${sah ? 'Sertifikat asli dan berlaku' : c.utuh ? 'Sertifikat telah dicabut' : 'Isi tidak cocok dengan segelnya'}</span><button class="btn kedua" id="ct">${ik('cetak')}Cetak</button></div>
  <div class="st-wadah naik"><article class="st ${sah ? '' : 'batal'}" aria-label="Sertifikat ${e(c.nomor)}">
    <svg class="st-latar" viewBox="0 0 1123 794" aria-hidden="true"><g fill="none" stroke="#1F4A63" stroke-width=".8">${PITA}</g><rect x="18" y="18" width="1087" height="758" fill="none" stroke="#0F2D40" stroke-width="1.2"/><rect x="25" y="25" width="1073" height="744" fill="none" stroke="#C5D1D9" stroke-width=".8"/></svg>
    <div class="st-isi">
      <header class="st-kepala"><img src="assets/logo-pipb.png" alt="Politeknik Industri Petrokimia Banten"><img src="assets/logo-kitirta.png" alt="Ki-Tirta"><div><b>POLITEKNIK INDUSTRI PETROKIMIA BANTEN</b><span>Unit Bahasa · Language Unit</span></div></header>
      <p class="st-label">CERTIFICATE</p><h1 class="st-judul">English Proficiency</h1><p class="st-sub">Sertifikat Kompetensi Bahasa Inggris</p><div class="st-garis"></div>
      <p class="st-pengantar">This is to certify that</p><p class="st-nama${c.nama.length > 30 ? ' panjang' : ''}">${e(c.nama)}</p>
      <p class="st-nim">NIM <code>${e(c.nim)}</code>${c.prodi ? '  ·  ' + e(c.prodi) : ''}</p>
      <p class="st-teks">has completed the Ki-Tirta English Proficiency Test, ITP Level 1 structure, held by the Language Unit of Politeknik Industri Petrokimia Banten on ${tgl}.</p>
      <div class="st-skor">${skor('TOTAL', c.total, 1)}${['L', 'S', 'R'].map(b => skor(NB[b].toUpperCase(), Math.round(c.bagian[b].skala))).join('')}</div>
      <p class="st-skala">${persen ? 'Score scale 0–100' : 'Score scale 310–677'} · standard error ±${c.galat}${c.dasar ? ' · Basis: ' + e(c.dasar) : ''}</p>
    </div>
    <div class="st-ttd2">${ttd(t.ketua)}${ttd(t.direktur)}</div>
    <div class="st-nomor"><span class="st-lbl">NO.</span><code>${e(c.nomor)}</code><span>Cilegon, ${tgl}</span></div>
    <div class="st-qr">${renderSVG(location.origin + '/#/cek/' + c.nomor, { border: 1, blackColor: '#0F2D40' })}<span>Scan to verify</span></div>
    <p class="st-catatan">Verify this certificate at ${e(location.host)}. Internal institutional test; not a TOEFL® score. TOEFL and TOEFL ITP are registered trademarks of ETS, which does not endorse this product.</p>
  </article></div></main>`;
  $('#ct').onclick = () => print();
}
rute();
