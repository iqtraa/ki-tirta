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
async function hlmCek(no) {
  let c; try { c = await get('/api/cek?nomor=' + encodeURIComponent(no)); }
  catch (x) { app.innerHTML = `<main class="cek-hal"><div class="kartu kecil-tengah naik">${ik('awas', 'besar bata')}<h1 class="h1">Sertifikat tidak ditemukan</h1><p>${e(x.message)}</p><a class="btn kedua" href="#/">${ik('kiri')}Kembali</a></div></main>`; return; }
  const sah = c.utuh && c.status === 'terbit', persen = c.jenis === 'persen', t = c.ttd || {};
  app.innerHTML = `<main class="cek-hal"><div class="cek-alat np"><a class="btn hantu" href="#/">${ik('kiri')}Kembali</a>
  <span class="status-sah ${sah ? 'ok' : 'x'}">${ik(sah ? 'audit' : 'awas')}${sah ? 'Sertifikat asli dan berlaku' : c.utuh ? 'Sertifikat telah dicabut' : 'Isi tidak cocok dengan segelnya'}</span><button class="btn kedua" id="ct">${ik('cetak')}Cetak</button></div>
  <article class="sert naik ${sah ? '' : 'batal'}"><div class="sert-bingkai">
    <header class="sert-kepala"><img src="assets/logo-pipb.png" alt=""><div><b>Politeknik Industri Petrokimia Banten</b><span>Unit Bahasa · Ki-Tirta</span></div><span class="sert-no">No. ${e(c.nomor)}</span></header>
    <p class="sert-label">Sertifikat Kompetensi Bahasa Inggris</p>
    <p class="m">diberikan kepada</p><h1 class="sert-nama">${e(c.nama)}</h1><p class="m">NIM ${e(c.nim)}${c.prodi ? ' · ' + e(c.prodi) : ''}</p>
    <div class="sert-skor"><div><span class="sert-angka">${c.total}</span><small>${persen ? 'dari 100' : 'skala 310–677'} · galat baku ±${c.galat}</small></div><div class="sert-jenjang"><small>Jenjang</small><b>${e(c.level)}</b></div>
    <div class="sert-bagian">${['L', 'S', 'R'].map(b => `<div><small>${NB[b]}</small><b>${Math.round(c.bagian[b].skala)}</b></div>`).join('')}</div></div>
    <p class="m sert-ket">${e(c.sesi)}, ${tglP(c.tanggal)}. Skema: ${e(c.skema)}.${c.dasar ? ` Dasar pengesahan: ${e(c.dasar)}.` : ''}</p>
    <footer class="sert-kaki"><div class="ttd"><small>${e(t.ketua?.jabatan || 'Ketua Unit Bahasa')}</small><i></i><b>${e(t.ketua?.nama || '')}</b>${t.ketua?.nip ? `<small>NIP ${e(t.ketua.nip)}</small>` : ''}</div>
    <div class="qr">${renderSVG(location.origin + '/#/cek/' + c.nomor, { border: 1 })}<small>Pindai untuk memeriksa</small></div>
    <div class="ttd"><small>${e(t.direktur?.jabatan || 'Direktur')}</small><i></i><b>${e(t.direktur?.nama || '')}</b>${t.direktur?.nip ? `<small>NIP ${e(t.direktur.nip)}</small>` : ''}</div></footer>
    <p class="sert-catatan">Ujian internal institusi dengan struktur ITP Level 1. Skor ini bukan skor TOEFL®. TOEFL and TOEFL ITP are registered trademarks of ETS. This product is not endorsed or approved by ETS.</p>
  </div></article></main>`;
  $('#ct').onclick = () => print();
}
rute();
