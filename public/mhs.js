// Ki-Tirta: halaman mahasiswa (beranda, peta, latihan, riwayat, ruang ujian)
import { $, $$, e, S, simpan, get, post, ambilBiner, coba, isian, kabar, ik, tgl, tglP, NB, NBP, kerangka, pasangKerangka, hidupkan, cincin, kosong, cip } from './inti.js';
import { rute } from './app.js';

const NAV = [
  { id: 'beranda', h: '#/', t: 'Beranda', ik: 'beranda', bawah: 1, g: 'Belajar' }, { id: 'peta', h: '#/peta', t: 'Peta kemampuan', ik: 'peta', bawah: 1, g: 'Belajar' },
  { id: 'latihan', h: '#/latihan', t: 'Latihan', ik: 'latih', bawah: 1, g: 'Belajar' }, { id: 'riwayat', h: '#/riwayat', t: 'Riwayat & sertifikat', ik: 'riwayat', bawah: 1, g: 'Hasil' },
];
const salam = () => { const j = new Date().getHours(); return j < 11 ? 'Selamat pagi' : j < 15 ? 'Selamat siang' : j < 18 ? 'Selamat sore' : 'Selamat malam'; };
const BAG = k => k.startsWith('Listening') ? 'L' : k.startsWith('Reading') ? 'R' : 'S';
const pendek = k => { const s = k.split(':').slice(1).join(':').trim() || k; return s[0].toUpperCase() + s.slice(1); };
const tingkat = x => x.n < 3 ? 'kabut' : x.kuasa < .5 ? 'lemah' : x.kuasa < .7 ? 'tumbuh' : 'kuat';
const TK = { kabut: 'Belum dijelajah', lemah: 'Perlu dikuatkan', tumbuh: 'Berkembang', kuat: 'Kuat' };
const NAMA_J = ['Mata Air', 'Anak Sungai', 'Sungai', 'Muara', 'Samudra'];

export async function halMhs(app, h) {
  const [jalur, q] = h.slice(1).split('?'), par = new URLSearchParams(q || '');
  if (jalur === '/latihan') return hlmLatihan(app, par.get('k'));
  const d = await get('/api/saya');
  if (jalur === '/peta') return hlmPeta(app, d, par.get('k'));
  if (jalur === '/riwayat') return hlmRiwayat(app, d);
  return hlmBeranda(app, d);
}

function posisi(d) { // jenjang saat ini dari hasil terakhir
  const akhir = d.riwayat.find(r => r.hasil && r.hasil.total != null), lv = akhir?.skema.level || [];
  const i = akhir ? lv.findIndex(l => l.nama === akhir.hasil.level) : -1;
  return { akhir, lv, i, berikut: lv[i + 1] || null, kurang: lv[i + 1] ? lv[i + 1].min - akhir.hasil.total : 0 };
}

// ---------- beranda
function hlmBeranda(app, d) {
  const { akhir, lv, i, berikut, kurang } = posisi(d), berjalan = d.riwayat.find(r => !r.selesai);
  const hp = /Mobi|Android|iPhone/i.test(navigator.userAgent), lemah = d.terampil.filter(x => x.n >= 1).slice(0, 4);
  const h = akhir?.hasil, persen = akhir?.skema.jenis === 'persen', lo = persen ? 0 : 310, hi = persen ? 100 : 677;
  const akurasi = d.latih.coba ? d.latih.benar / d.latih.coba : 0;
  const isi = `<div class="kepala-hal naik"><div><p class="eyebrow">${e(d.prodi || 'Mahasiswa')} · NIM ${e(d.nim)}</p><h1 class="h1">${salam()}, ${e(d.nama.split(' ')[0])}</h1>
    <p class="m">${d.jatuh ? `<b>${d.jatuh} soal</b> menunggu diulang hari ini. Sepuluh menit cukup.` : akhir ? 'Lanjutkan perjalanan dari keterampilan yang paling lemah.' : 'Mulailah dengan tes penempatan agar jalur belajar Anda tepat.'}</p></div>
    <a class="btn utama" href="#/latihan">${ik('latih')}Latihan sekarang</a></div>
  <div class="dasbor">
    <section class="kartu gelap naik k7" style="--i:1">
      <div class="kartu-kepala"><span class="eyebrow terang">Skor terakhir</span>${akhir ? `<span class="m terang">${e(akhir.nama)} · ${tglP(akhir.selesai)}</span>` : ''}</div>
      ${h ? `<div class="skor-utama"><div class="cincin-skor">${cincin((h.total - lo) / (hi - lo), { r: 62, tebal: 10, kelas: 'terang' })}<div><b data-hitung="${h.total}">${h.total}</b><small>${persen ? 'dari 100' : '310–677'}</small></div></div>
        <div class="skor-ket"><span class="jenjang-lencana">${e(h.level || 'Belum ditetapkan')}</span><p>Galat baku ±${h.galat}. ${h.dekatBatas.length ? `Dekat batas ${e(h.dekatBatas.join(', '))}; baca bersama galatnya.` : berikut ? `<b>${kurang} poin</b> lagi menuju ${e(berikut.nama)}.` : 'Jenjang tertinggi tercapai.'}</p>
        <div class="bagian3">${['L', 'S', 'R'].map((b, j) => { const x = h.bagian[b], p = x.n ? x.x / x.n : 0; return `<div><span>${NB[b]}<b>${x.skala == null ? '–' : Math.round(x.skala)}</b></span><i style="--p:${p};--i:${j}"></i><small>${x.x}/${x.n} benar</small></div>`; }).join('')}</div></div></div>
        ${berikut && i >= 0 ? `<div class="menuju"><span>Menuju <b>${e(berikut.nama)}</b></span><span>${h.total} / ${berikut.min}</span><i style="--p:${Math.max(0, Math.min(1, (h.total - lv[i].min) / (berikut.min - lv[i].min)))}"></i></div>` : ''}
        <p class="catatan-kaki">${e(akhir.skema.nama)}${akhir.skema.disahkan ? '' : ' · skema belum disahkan'} · bukan skor TOEFL® resmi${akhir.contoh ? ' · <b>sesi contoh</b>, jangan dipakai untuk keputusan' : ''}</p>`
      : `<div class="tanpa-skor"><h3 class="h2">Belum ada skor</h3><p>Ikuti tes penempatan dengan kode sesi dari Unit Bahasa. Hasilnya menentukan titik awal Anda di peta.</p></div>
        <ol class="alur-tirta">${[['Tes', 'Tes penempatan struktur ITP: Listening, Structure, Reading.'], ['Refleksi', 'Peta menunjukkan keterampilan yang kuat dan yang lemah.'], ['Instruksi', 'Latihan harian dari keterampilan terlemah, diulang berjarak.'], ['Tingkat', 'Naik jenjang dari Mata Air sampai Samudra.'], ['Atestasi', 'Sertifikat institusi yang dapat diperiksa keasliannya.']].map(([t2, s2], j) => `<li style="--i:${j}"><span>0${j + 1}</span><b>${t2}</b><small>${s2}</small></li>`).join('')}</ol>`}
    </section>
    <section class="kartu naik k5" style="--i:2">
      <div class="kartu-kepala"><h2 class="h3">${berjalan ? 'Lanjutkan ujian' : 'Masuk ruang ujian'}</h2>${berjalan ? cip('sedang berjalan', 'emas') : ''}</div>
      ${berjalan ? `<p class="m">${e(berjalan.nama)} belum selesai. Masukkan lagi kode sesinya.</p>` : '<p class="m">Masukkan enam huruf kode sesi dari pengawas.</p>'}
      <form id="fu" class="tumpuk">
        <label class="kode-kotak"><span class="sr">Kode sesi</span><input name="kode" id="ksesi" maxlength="6" required autocapitalize="characters" autocomplete="off" spellcheck="false" inputmode="text">${'<i></i>'.repeat(6)}</label>
        <div class="pilih-alat" role="radiogroup" aria-label="Perangkat">${[['komputer', 'Komputer kampus'], ['laptop', 'Laptop pribadi'], ['hp', 'Handphone']].map(([v, t]) => `<label><input type="radio" name="perangkat" value="${v}" ${(hp ? v === 'hp' : v === 'komputer') ? 'checked' : ''}>${ik(v)}<span>${t}</span></label>`).join('')}</div>
        <label class="ruas ruang-isi" id="ruangK" hidden><span>${ik('kunci')}Kode ruang (4 angka di layar pengawas)</span><input class="in kode-ruang" name="ruang" inputmode="numeric" maxlength="4" autocomplete="off" pattern="[0-9]{4}"></label>
        <button class="btn utama besar">${ik('panah')}Masuk ruang ujian</button>
        <p class="m kecil">${ik('info')}Dicatat: jam jawaban dan berapa kali halaman ditinggalkan. Kamera dan mikrofon tidak dipakai.</p>
      </form>
    </section>
    <section class="kartu naik k8" style="--i:3">
      <div class="kartu-kepala"><h2 class="h3">Perjalanan jenjang</h2><a href="#/peta" class="tautan">Buka peta ${ik('panah')}</a></div>
      ${skalaJenjang(lv.length ? lv : NAMA_J.map((n, j) => ({ nama: n })), i)}
      <div class="sub-judul"><span>Penguasaan per bagian</span><small>titik kecil = keterampilan · titik besar = rata-rata</small></div>
      ${skala(['L', 'S', 'R'].map(b => { const a = d.terampil.filter(x => BAG(x.k) === b && x.n), n = a.reduce((s, x) => s + x.n, 0), rata = n ? a.reduce((s, x) => s + x.b, 0) / n : null;
        return { label: NB[b], p: rata, titik: a.map(x => x.kuasa), nilai: rata == null ? 'belum' : Math.round(rata * 100) + '%' }; }))}
    </section>
    <section class="kartu naik k4" style="--i:4">
      <div class="kartu-kepala"><h2 class="h3">Latihan</h2>${d.jatuh ? cip(d.jatuh + ' jatuh tempo', 'emas') : ''}</div>
      <div class="latih-ring">${cincin(akurasi, { r: 38, tebal: 8 })}<div><b data-hitung="${Math.round(akurasi * 100)}">0</b><small>% tepat</small></div></div>
      <div class="angka-kecil"><div><b data-hitung="${d.latih.soal}">0</b><small>soal dicoba</small></div><div><b data-hitung="${d.latih.coba}">0</b><small>kali menjawab</small></div></div>
      <a href="#/latihan" class="btn kedua penuh">${ik('putar')}${d.jatuh ? 'Ulang yang jatuh tempo' : 'Mulai latihan'}</a>
    </section>
    <section class="kartu naik k6" style="--i:5"><div class="kartu-kepala"><h2 class="h3">Perlu dikuatkan</h2><a class="tautan" href="#/peta">Semua ${ik('panah')}</a></div>
      ${lemah.length ? `<ul class="daftar-lemah">${lemah.map(x => `<li><span class="min"><b>${e(pendek(x.k))}</b><small>${NB[BAG(x.k)]} · ${x.n < 3 ? 'data sedikit' : Math.round(x.kuasa * 100) + '% dikuasai'}</small></span>${trekMini(x.n < 3 ? null : x.kuasa)}<a class="btn kedua kecil" href="#/latihan?k=${encodeURIComponent(x.k)}">Latih</a></li>`).join('')}</ul>` : kosong('peta', 'Peta masih berkabut', 'Terisi sesudah ujian atau latihan pertama.')}
    </section>
    <section class="kartu naik k6" style="--i:6"><div class="kartu-kepala"><h2 class="h3">Riwayat terakhir</h2><a class="tautan" href="#/riwayat">Semua ${ik('panah')}</a></div>
      ${d.riwayat.length ? `<ul class="daftar-riwayat">${d.riwayat.slice(0, 4).map(r => `<li><span class="tujuan ${r.tujuan}">${ik(r.tujuan === 'sertifikat' ? 'sertifikat' : r.tujuan === 'latihan' ? 'latih' : 'bendera')}</span><span class="min"><b>${e(r.nama)}</b><small>${r.selesai ? tglP(r.selesai) : 'sedang berjalan'} · ${e(r.tujuan)}</small></span>${r.hasil ? `<b class="angka">${r.hasil.total ?? '–'}</b>` : `<small class="m">${r.selesai ? 'menunggu sesi ditutup' : ''}</small>`}${r.nomor ? `<a class="btn hantu ikon" href="#/cek/${e(r.nomor)}" title="Sertifikat">${ik('sertifikat')}</a>` : ''}</li>`).join('')}</ul>` : kosong('riwayat', 'Belum ada riwayat', 'Ujian yang selesai akan tampil di sini.')}
    </section>
  </div>`;
  app.innerHTML = kerangka({ nav: NAV.map(n => n.id === 'latihan' && d.jatuh ? { ...n, n: d.jatuh } : n), aktif: 'beranda', judul: '<span class="m">Beranda</span>', isi });
  pasangKerangka();
  $$('[data-ke]').forEach(k => k.onclick = ev => { if (!ev.target.closest('a,button')) location.hash = k.dataset.ke; });
  const ks = $('#ksesi'), kotak = $$('.kode-kotak i'), isiK = () => { ks.value = ks.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); kotak.forEach((b, j) => { b.textContent = ks.value[j] || ''; b.classList.toggle('isi-k', !!ks.value[j]); b.classList.toggle('aktif', j === Math.min(5, ks.value.length)); }); }; ks.oninput = isiK; isiK();
  $('#fu').onsubmit = coba(async () => {
    const f = isian($('#fu')); f.kode = f.kode.trim().toUpperCase(); f.lanjut = simpan.get('lanjut.' + S.diri.nim + f.kode); f.ket = `${innerWidth}x${innerHeight}`;
    if (!f.ruang) delete f.ruang;
    let k; try { k = await post('/api/ujian/mulai', f); } catch (x) { if (x.s !== 428) throw x; const r = $('#ruangK'); const baru = r.hidden; r.hidden = false; r.querySelector('input').value = ''; r.querySelector('input').focus(); if (baru) return kabar('Sesi ini berpengawas. Ketik kode ruang yang tampil di layar pengawas.'); throw x; }
    if (k.lanjut) simpan.set('lanjut.' + S.diri.nim + f.kode, k.lanjut);
    if (k.selesai) return kabar('Ujian ini sudah selesai.'); document.documentElement.requestFullscreen?.().catch(() => {}); hlmUjian(app, k);
  });
}
// ---------- komponen skala: garis tipis 0–100%, titik penguasaan, dan satu aliran biru lembut yang menghubungkan titik.
// baris: { label, p (0..1 atau null), titik: [p kecil...], nilai, sub, kunci }
const AMBANG = [.5, .7]; // batas Perlu dikuatkan / Berkembang / Kuat (sama dengan fungsi tingkat)
function aliranD(pts) { // kurva bertangen tegak antar-baris: mengalir seperti air, bukan garis patah
  return pts.map(([x, y], k) => { if (!k) return `M${x} ${y}`; const [x0, y0] = pts[k - 1], ym = (y0 + y) / 2; return `C${x0} ${ym} ${x} ${ym} ${x} ${y}`; }).join(' ');
}
function skala(baris, { pilih, kelas = '' } = {}) {
  const n = baris.length, pts = baris.map((b, j) => b.p == null ? null : [+(b.p * 100).toFixed(2), +((j + .5) / n * 100).toFixed(2)]).filter(Boolean);
  return `<div class="skala ${kelas}" style="--n:${n}">
    <div class="sk-latar" aria-hidden="true">${AMBANG.map(a => `<i style="--p:${a}"></i>`).join('')}${pts.length > 1 ? `<svg class="sk-aliran" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${aliranD(pts)}"/></svg>` : ''}</div>
    ${baris.map((b, j) => `<div class="sk-baris${b.kunci && b.kunci === pilih ? ' dipilih' : ''}${b.p == null ? ' sk-kosong' : ''}" style="--j:${j}"${b.kunci ? ` data-k="${e(b.kunci)}" tabindex="0" role="button" aria-label="${e(b.label)}: ${e(b.nilai)}"` : ''}>
      <span class="sk-label">${e(b.label)}</span>
      <span class="sk-garis">${(b.titik || []).map(p => `<i style="--p:${p}"></i>`).join('')}<b style="--p:${b.p ?? 0}"></b></span>
      <span class="sk-nilai">${e(b.nilai)}${b.sub ? `<small>${e(b.sub)}</small>` : ''}</span></div>`).join('')}
  </div>`;
}
const trekMini = p => `<span class="trek-mini${p == null ? ' sk-kosong' : ''}" style="--p:${p ?? 0}"><b></b></span>`;
function skalaJenjang(lv, i) {
  const n = lv.length, x = j => j / (n - 1 || 1), nm = l => String(l.nama).split('·').pop().trim();
  return `<div class="jenjang-skala" style="--capai:${Math.max(0, i) / (n - 1 || 1)}"><div class="js-garis"><i></i></div>
    ${lv.map((l, j) => `<div class="js-titik ${j < i ? 'lalu' : j === i ? 'kini' : ''}" style="--x:${x(j)}"><i></i><b>${e(nm(l))}</b><small>${j === i ? 'Anda di sini' : l.min != null ? '≥ ' + l.min : i < 0 && !j ? 'mulai di sini' : ''}</small></div>`).join('')}</div>`;
}

// ---------- peta kemampuan: tiap keterampilan satu baris skala; aliran menghubungkan penguasaan dari atas ke bawah
const SUMBU = '<span class="sk-sumbu" aria-hidden="true"><i style="--p:0">0</i><i style="--p:.5">50</i><i style="--p:.7">70</i><i style="--p:1">100%</i></span>';
function hlmPeta(app, d, pilihAwal) {
  const { lv, i, berikut, kurang } = posisi(d), lvl = lv.length ? lv : NAMA_J.map(n => ({ nama: n }));
  const grup = { L: [], S: [], R: [] }; for (const x of d.terampil) grup[BAG(x.k)].push(x);
  for (const b in grup) grup[b].sort((p, q) => pendek(p.k).localeCompare(pendek(q.k)));
  const semua = Object.values(grup).flat(), hitung = st => semua.filter(x => tingkat(x) === st).length;
  const awal = semua.find(s => s.k === pilihAwal) || semua.slice().sort((a, z) => (tingkat(a) === 'kabut') - (tingkat(z) === 'kabut') || a.kuasa - z.kuasa)[0];
  const blok = pilih => Object.entries(grup).filter(([, a]) => a.length).map(([b, a]) => { const ada = a.filter(x => x.n >= 3), rata = ada.length ? ada.reduce((s, x) => s + x.kuasa, 0) / ada.length : null;
    return `<section class="peta-blok"><header class="peta-blok-kepala"><div><h2>${NBP[b]}</h2><small>${a.length} keterampilan · ${rata == null ? 'belum ada data' : 'rata-rata ' + Math.round(rata * 100) + '%'}</small></div>${SUMBU}<span></span></header>
      ${skala(a.map(x => ({ label: pendek(x.k), kunci: x.k, p: x.n < 3 ? null : x.kuasa, nilai: x.n < 3 ? 'belum' : Math.round(x.kuasa * 100) + '%', sub: x.n < 3 ? '' : TK[tingkat(x)].toLowerCase() })), { pilih, kelas: 'rinci' })}</section>`; }).join('');
  const isi = `<div class="kepala-hal naik"><div><p class="eyebrow">Peta kemampuan</p><h1 class="h1">Keterampilan yang sudah dan belum Anda kuasai</h1>
    <p class="m">Setiap baris satu keterampilan ITP. Titik bergeser ke kanan seiring penguasaan dari ujian dan latihan; aliran biru menghubungkan semuanya.</p></div>
    <dl class="ringkas-angka">${['kuat', 'tumbuh', 'lemah', 'kabut'].map(st => `<div><dt>${TK[st]}</dt><dd>${hitung(st)}</dd></div>`).join('')}</dl></div>
  <div class="peta-tata">
    <section class="kartu peta-kanvas naik" style="--i:1"><div id="pb">${blok(awal?.k)}</div>
      <p class="peta-alat">Garis tipis di 50% dan 70% memisahkan <i>perlu dikuatkan</i>, <i>berkembang</i>, dan <i>kuat</i>. Pilih satu baris untuk rincian.</p></section>
    <aside class="peta-sisi">
      <section class="kartu naik" style="--i:2" id="rinci"></section>
      <section class="kartu naik" style="--i:3"><div class="kartu-kepala"><h2 class="h3">Jenjang</h2></div>
        ${i < 0 ? '<p class="m">Belum ada skor resmi. Ikuti tes penempatan untuk menentukan titik awal.</p>' : `<p class="m">Anda di <b>${e(lv[i].nama)}</b>.${berikut ? ` Perlu <b>${kurang}</b> poin lagi menuju ${e(berikut.nama)}.` : ' Jenjang tertinggi.'}</p>`}
        <ol class="tangga">${lvl.map((l, j) => `<li class="${j < i ? 'lalu' : j === i ? 'kini' : ''}"><span>${String(j + 1).padStart(2, '0')}</span><b>${e(String(l.nama).split('·').pop().trim())}</b><small>${l.min != null ? '≥ ' + l.min : ''}</small></li>`).join('')}</ol></section>
    </aside></div>`;
  app.innerHTML = kerangka({ nav: NAV, aktif: 'peta', judul: '<span class="m">Peta kemampuan</span>', isi });
  pasangKerangka();
  const rinci = k => {
    const x = semua.find(s => s.k === k);
    $$('#pb .sk-baris').forEach(g => g.classList.toggle('dipilih', g.dataset.k === x?.k));
    if (!x) { $('#rinci').innerHTML = kosong('peta', 'Belum ada keterampilan', 'Bank soal belum berisi soal yang siap.'); return; }
    const t = tingkat(x), saran = { kabut: 'Data masih sedikit. Kerjakan beberapa soal agar peta tidak menebak.', lemah: 'Mulai dari soal tingkat rendah, baca pembahasannya, lalu ulangi sesuai jadwal.', tumbuh: 'Hampir stabil. Ulangi soal jatuh tempo dan naikkan tingkat kesulitan.', kuat: 'Pertahankan dengan pengulangan berjarak; fokuskan waktu ke keterampilan lain.' }[t];
    $('#rinci').innerHTML = `<p class="eyebrow">${NBP[BAG(x.k)]}</p><h2 class="h2">${e(pendek(x.k))}</h2>
      <div class="rinci-angka${x.n < 3 ? ' kosong-data' : ''}"><b>${x.n < 3 ? 'Belum ada data' : Math.round(x.kuasa * 100) + '%'}</b><span><span class="status-teks ${t}">${TK[t]}</span><small>${x.b} benar dari ${x.n} jawaban</small></span></div>
      ${trekMini(x.n < 3 ? null : x.kuasa)}
      <p class="m">${saran}</p><a class="btn utama penuh" href="#/latihan?k=${encodeURIComponent(x.k)}">Latih keterampilan ini</a>`;
    $('#rinci').classList.remove('segar'); void $('#rinci').offsetWidth; $('#rinci').classList.add('segar');
  };
  $('#pb').onclick = ev => { const g = ev.target.closest('.sk-baris[data-k]'); if (g) rinci(g.dataset.k); };
  $('#pb').onkeydown = ev => { const g = ev.target.closest('.sk-baris[data-k]'); if (g && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); rinci(g.dataset.k); } };
  rinci(awal?.k);
}

// ---------- riwayat
function hlmRiwayat(app, d) {
  const isi = `<div class="kepala-hal naik"><div><p class="eyebrow">${ik('riwayat')}Riwayat & sertifikat</p><h1 class="h1">Semua ujian Anda</h1><p class="m">Hasil sesi sertifikat dibuka sesudah sesi ditutup. Sertifikat terbit sesudah disahkan Ketua Unit Bahasa dan Direktur.</p></div></div>
  ${d.riwayat.length ? `<div class="garis-waktu">${d.riwayat.map((r, j) => `<article class="kartu gw-item naik" style="--i:${j}"><span class="gw-titik ${r.tujuan}">${ik(r.tujuan === 'sertifikat' ? 'sertifikat' : r.tujuan === 'latihan' ? 'latih' : 'bendera')}</span>
    <div class="gw-kepala"><div><b class="h3">${e(r.nama)}</b><small class="m">${r.selesai ? tgl(r.selesai) : 'sedang berjalan'} · ${e(r.tujuan)}${r.contoh ? ' · sesi contoh' : ''}</small></div>
    ${r.hasil ? `<div class="gw-skor"><b>${r.hasil.total ?? '–'}</b><span class="jenjang-lencana kecil">${e(r.hasil.level || '–')}</span></div>` : cip(r.selesai ? 'menunggu sesi ditutup' : 'berjalan', 'emas')}</div>
    ${r.hasil ? `<div class="bagian3 terang-tidak">${['L', 'S', 'R'].map((b, j) => { const x = r.hasil.bagian[b], p = x.n ? x.x / x.n : 0; return `<div><span>${NB[b]}<b>${x.skala == null ? '–' : Math.round(x.skala)}</b></span><i style="--p:${p};--i:${j}"></i><small>${x.x}/${x.n} benar</small></div>`; }).join('')}</div>` : ''}
    ${r.nomor ? `<a class="btn kedua" href="#/cek/${e(r.nomor)}">${ik('sertifikat')}Buka sertifikat ${e(r.nomor)}</a>` : ''}</article>`).join('')}</div>` : `<div class="kartu">${kosong('riwayat', 'Belum ada ujian', 'Masuk ruang ujian dari Beranda dengan kode sesi dari pengawas.', '<a class="btn utama" href="#/">Ke beranda</a>')}</div>`}`;
  app.innerHTML = kerangka({ nav: NAV, aktif: 'riwayat', judul: '<span class="m">Riwayat</span>', isi });
  pasangKerangka();
}

// ---------- latihan: satu soal satu layar, umpan balik dari bawah
function teksSoal(q, part) {
  if (part !== 'S2') return e(q.teks);
  let s = e(q.teks); 'ABCD'.split('').forEach((h, i) => { const o = e(q.opsi[i]); s = s.replace(`[${h}]${o}`, `<u>${o}</u><sup>${h}</sup>`); }); return s;
}
async function hlmLatihan(app, fokus) {
  const sesi = simpan.get('sesiLatih') || { n: 0, benar: 0 };
  let x; try { x = await get('/api/latihan' + (fokus ? '?k=' + encodeURIComponent(fokus) : '')); } catch (z) { x = { galat: z.message }; }
  const tutup = `<a class="btn hantu ikon" href="#/" aria-label="Tutup latihan">${ik('tutup')}</a>`;
  if (x.galat || x.habis) {
    app.innerHTML = `<main class="latih-hal"><header class="latih-atas">${tutup}<div class="latih-kemajuan"><i style="--p:1"></i></div></header><div class="latih-selesai naik">${ik(x.galat ? 'info' : 'centang', 'besar')}<h1 class="h1">${x.galat ? 'Belum ada soal latihan' : 'Latihan hari ini tuntas'}</h1><p class="m">${x.galat ? e(x.galat) : `Soal berikutnya dijadwalkan ${tgl(x.berikut)}. Pengulangan berjarak bekerja paling baik bila tidak dipaksakan.`}</p>${sesi.n ? `<p><b>${sesi.benar}/${sesi.n}</b> benar pada sesi ini.</p>` : ''}<a class="btn utama" href="#/">Kembali ke beranda</a></div></main>`;
    simpan.set('sesiLatih', null); return;
  }
  const t = x.terampil, p = Math.min(1, sesi.n / 10);
  app.innerHTML = `<main class="latih-hal"><header class="latih-atas">${tutup}<div class="latih-kemajuan" title="${sesi.n} dari 10 soal sesi ini"><i style="--p:${p}"></i></div><span class="latih-skor">${ik('centang')}${sesi.benar}</span></header>
  <section class="latih-isi naik"><p class="eyebrow">${ik(x.audio ? 'dengar' : 'latih')}${e(x.alasan)}${fokus && x.terampil === fokus ? ' · fokus' : ''}</p>
    <h1 class="h2">${e(pendek(t))} <small class="m">${NBP[BAG(t)]} · tingkat ${x.jenjang}</small></h1>
    ${x.audio ? `<button class="tombol-dengar" id="dg">${ik('dengar')}<span><b>Dengarkan</b><small>Di latihan, audio boleh diulang</small></span></button>` : x.stimulus ? `<div class="stim kecil"><p>${e(x.stimulus)}</p></div>` : ''}
    <p class="soal-q">${x.part === 'S2' ? '<small>Pilih bagian bergaris bawah yang salah.</small>' : ''}${teksSoal(x, x.part)}</p>
    <div class="opsi-daftar">${x.opsi.map((o, i) => `<button class="opsi" data-i="${i}"><i>${'ABCD'[i]}</i><span>${e(o)}</span><kbd>${i + 1}</kbd></button>`).join('')}</div>
  </section><div class="umpan" id="ub" aria-live="polite"></div></main>`;
  let a; if (x.audio) $('#dg').onclick = coba(async () => { if (!a) { a = new Audio(URL.createObjectURL(await ambilBiner('/api/audio/' + encodeURIComponent(x.set)))); S.bersih = () => a.pause(); } a.currentTime = 0; $('#dg').classList.add('main'); a.onended = () => $('#dg')?.classList.remove('main'); await a.play(); });
  const o = $$('.opsi'); let selesai = false;
  const jawab = coba(async i => {
    if (selesai) return; selesai = true; o.forEach(y => y.disabled = true); o[i].classList.add('dipilih'); let r;
    try { r = await post('/api/latihan/jawab', { butir: x.butir, pilih: i }); } catch (z) { selesai = false; o.forEach(y => y.disabled = false); throw z; }
    o[r.kunci].classList.add('benar'); if (!r.benar) o[i].classList.add('keliru');
    sesi.n++; if (r.benar) sesi.benar++; simpan.set('sesiLatih', sesi); $('.latih-kemajuan i').style.setProperty('--p', Math.min(1, sesi.n / 10));
    const ub = $('#ub'); ub.className = 'umpan buka ' + (r.benar ? 'ok' : 'x');
    ub.innerHTML = `<div class="umpan-isi"><span class="umpan-ikon">${ik(r.benar ? 'centang' : 'tutup')}</span><div><h3 class="h2">${r.benar ? 'Tepat!' : 'Belum tepat'}</h3><p>${r.benar ? '' : `Jawaban: <b>${'ABCD'[r.kunci]}. ${e(x.opsi[r.kunci])}</b>. `}${e(r.bahas)}</p>${r.naskah ? `<details><summary>Naskah audio</summary><p class="naskah">${e(r.naskah)}</p></details>` : ''}<small>Diulang ${tgl(r.jatuh)}</small></div><button class="btn ${r.benar ? 'utama' : 'bahaya'} besar" id="lj">Lanjut ${ik('panah')}</button></div>`;
    $('#lj').focus(); $('#lj').onclick = () => { if (sesi.n >= 10) { simpan.set('sesiLatih', null); kabar(`Sesi selesai: ${sesi.benar}/10 benar.`); location.hash = '#/'; } else rute(); };
  });
  o.forEach(b => b.onclick = () => jawab(+b.dataset.i));
  const kunci = ev => { if (!document.contains(o[0])) return removeEventListener('keydown', kunci); const m = { 1: 0, 2: 1, 3: 2, 4: 3, a: 0, b: 1, c: 2, d: 3 }[ev.key.toLowerCase()]; if (m != null && !selesai && !ev.target.closest('input,textarea')) jawab(m); };
  addEventListener('keydown', kunci); const lama = S.bersih; S.bersih = () => { removeEventListener('keydown', kunci); lama?.(); };
}

// ---------- hasil (dipakai di akhir ujian)
function kartuHasil(r) {
  const h = r.hasil; if (!h) return `<div class="kosong">${ik('jam')}<h3 class="h3">Hasil dibuka sesudah sesi ditutup</h3><p class="m">Pada sesi sertifikat, semua peserta menerima hasil bersamaan.</p></div>`;
  const s = r.skema, p = s.jenis === 'persen';
  return `${h.total === null ? `<p class="salah">${e(h.alasan)}</p>` : `<div class="skor-utama gelap-tidak"><div class="cincin-skor">${cincin((h.total - (p ? 0 : 310)) / (p ? 100 : 367), { r: 62, tebal: 10 })}<div><b data-hitung="${h.total}">${h.total}</b><small>${p ? 'dari 100' : '310–677'}</small></div></div>
  <div class="skor-ket"><span class="jenjang-lencana">${ik('ombak')}${e(h.level || 'belum ditetapkan')}</span><p>Galat baku ±${h.galat}.${h.dekatBatas.length ? ` Dekat batas ${e(h.dekatBatas.join(', '))}.` : ''}</p>
  <div class="bagian3 terang-tidak">${['L', 'S', 'R'].map((b, j) => { const x = h.bagian[b], q = x.n ? x.x / x.n : 0; return `<div><span>${NB[b]}<b>${x.skala == null ? '–' : Math.round(x.skala)}</b></span><i style="--p:${q};--i:${j}"></i><small>${x.x}/${x.n} benar</small></div>`; }).join('')}</div></div></div>`}
  <p class="m kecil">${e(s.nama)}. ${e(s.sumber)}${s.disahkan ? '' : ' Skema belum disahkan.'} Bukan skor TOEFL® resmi.</p>${r.contoh ? '<p class="peringatan">Sesi contoh: soal sedikit dan belum ditelaah. Jangan dipakai untuk keputusan.</p>' : ''}`;
}

// ---------- ruang ujian (logika sama dengan prototipe sebelumnya; tampilan baru)
// Audio ujian: diunduh tersegel ke memori sebelum bagiannya dibuka, tidak pernah menjadi berkas.
// Kunci per set baru keluar dari server saat tombol putar ditekan, ketika bagiannya terbuka.
const Gudang = { seg: {}, janji: {} };
function unduhAudio(k, ids, kabarkan) {
  let n = 0; const jumlah = ids.length; if (!jumlah) return Promise.resolve();
  const satu = async sid => { if (Gudang.seg[sid]) return; for (let c = 0; c < 4; c++) { try { Gudang.seg[sid] = await (await ambilBiner(`/api/ujian/paket?id=${encodeURIComponent(k.id)}&set=${encodeURIComponent(sid)}`)).arrayBuffer(); return; } catch (x) { if (x.s && x.s < 500) throw x; await new Promise(r => setTimeout(r, 800 * (c + 1) + Math.random() * 600)); } } throw new Error('Audio gagal diunduh.'); };
  // dua sekaligus, jeda acak di awal agar 150 peserta tidak menyerbu server pada detik yang sama
  const antre = ids.slice(); const kerja = async () => { while (antre.length) { const s = antre.shift(); Gudang.janji[s] ||= satu(s).finally(() => kabarkan?.(++n, jumlah)); await Gudang.janji[s].catch(() => { delete Gudang.janji[s]; }); } };
  return new Promise(r => setTimeout(r, Math.random() * 4000)).then(() => Promise.all([kerja(), kerja()]));
}
async function bukaAudio(sid, kunci) {
  const seg = Gudang.seg[sid]; if (!seg) throw new Error('Audio belum terunduh.');
  if (!crypto.subtle) throw new Error('Audio ujian hanya berjalan di alamat aman (https). Hubungi pengawas.');
  const k = await crypto.subtle.importKey('raw', Uint8Array.from(atob(kunci), c => c.charCodeAt(0)), 'AES-GCM', false, ['decrypt']);
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(seg, 0, 12) }, k, new Uint8Array(seg, 12));
}
let konteks = null;
function hlmUjian(app, k) {
  S.perangkat = k.lanjut || S.perangkat;
  let selisih = k.jamServer - Date.now(), kini = 0, mode = 'baca', mati = false, tunda = simpan.get('tunda.' + k.id) || {}, sibuk = false, au = null, auSet = null, blobs = {};
  const ragu = new Set(simpan.get('ragu.' + k.id) || []);
  const server = () => Date.now() + selisih, datar = () => k.blok ? k.blok.sets.flatMap(s => s.butir.map(q => ({ s, q }))) : [];
  let siapAudio = 0, totalAudio = 0;
  const mulaiUnduh = ids => { const baru = (ids || []).filter(i => !Gudang.seg[i] && !Gudang.janji[i]); if (!baru.length) return; totalAudio = (ids || []).length; unduhAudio(k, baru, () => { siapAudio = (ids || []).filter(i => Gudang.seg[i]).length; tandaAudio(); }).catch(x => kabar(x.message, 'x')); };
  const tandaAudio = () => { const t = $('#sa'); if (!t || !totalAudio) return; siapAudio = Object.keys(Gudang.seg).length; t.innerHTML = siapAudio >= totalAudio ? `${ik('dengar')}Audio siap` : `<span class="pemuat kecil"></span>Menyiapkan audio ${siapAudio}/${totalAudio}`; t.className = 'simpan-status ' + (siapAudio >= totalAudio ? 'ok' : ''); };
  const terapkan = n => { mulaiUnduh(n.unduh); const ganti = n.blok?.bagian !== k.blok?.bagian || n.selesai; selisih = n.jamServer - Date.now(); if (ganti) { k = n; kini = 0; mode = 'baca'; henti(); terapTunda(); gambar(); } else k.jadwal = n.jadwal; };
  const terapTunda = () => { for (const { q } of datar()) if (tunda[q.id] != null) q.pilih = tunda[q.id]; };
  const henti = () => { try { au?.stop(); } catch {} au = null; auSet = null; };
  async function kirim() {
    const b = Object.entries(tunda); if (!b.length || sibuk) return; sibuk = true;
    try { const r = await post('/api/ujian/jawab', { id: k.id, jawab: b.map(([butir, pilih]) => ({ butir, pilih })) }); for (const [i, v] of b) if (tunda[i] === v) delete tunda[i]; simpan.set('tunda.' + k.id, tunda); if (r.tolak.length) kabar(r.tolak.length + ' jawaban ditolak karena bagiannya sudah ditutup.', 'x'); }
    catch (x) { if (x.s === 409) { mati = true; kabar(x.message, 'x'); } } finally { sibuk = false; tanda(); }
  }
  async function segar() { if (mati) return; try { terapkan(await post('/api/ujian/keadaan', { id: k.id })); } catch (x) { if (x.s === 409) { mati = true; app.innerHTML = `<main class="cek-hal"><div class="kartu kecil-tengah">${ik('awas', 'besar bata')}<h1 class="h1">Ujian dipindahkan</h1><p>${e(x.message)}</p></div></main>`; } } }
  const tanda = () => { const n = Object.keys(tunda).length, s = $('#sv'); if (s) { s.innerHTML = n ? `${ik('awas')}${n} menunggu jaringan` : `${ik('centang')}Tersimpan`; s.className = 'simpan-status ' + (n ? 'x' : 'ok'); } };
  function gambar() {
    if (k.selesai) { S.bersih?.(); document.exitFullscreen?.().catch(() => {}); app.innerHTML = `<main class="cek-hal"><div class="kartu hasil-akhir naik"><p class="eyebrow">${ik('bendera')}${e(k.sesi)}</p><h1 class="h1">Ujian selesai</h1>${kartuHasil(k)}<a href="#/" class="btn utama" id="bl">${ik('beranda')}Kembali ke beranda</a></div></main>`; hidupkan(app); $('#bl').onclick = ev => { ev.preventDefault(); location.hash = '#/'; rute(); }; return; }
    if (!k.blok) { app.innerHTML = `<main class="cek-hal"><div class="kartu kecil-tengah"><div class="pemuat"></div><h1 class="h1">Menunggu bagian dibuka</h1><p class="m">Halaman ini berpindah sendiri menurut jam server.</p><p class="simpan-status" id="sa"></p></div></main>`; return; }
    const D = datar(), { s, q } = D[kini], teks = !s.audio && s.stimulus, tot = k.jadwal.reduce((a, x) => a + x.menit, 0), st = server(), terisi = D.filter(x => x.q.pilih != null).length;
    app.innerHTML = `<div class="uj"><header class="uj-atas"><div class="uj-judul"><img src="assets/logo-pipb.png" alt=""><div><b>${e(k.blok.nama)}</b><small>${e(k.sesi)}</small></div></div>
      <span class="simpan-status" id="sa"></span><span class="simpan-status" id="sv"></span><span class="uj-terisi">${terisi}/${D.length} terjawab</span><span class="uj-jam" id="jam" aria-label="Sisa waktu bagian">${ik('jam')}<b></b></span></header>
    <div class="lajur">${k.jadwal.map(x => `<div class="${x.bagian === k.blok.bagian ? 'kini' : st >= x.tutup ? 'lalu' : ''}" style="flex:${x.menit / tot}"><i></i><span>${NB[x.bagian]} <small>${x.menit} mnt</small></span></div>`).join('')}</div>
    <main class="meja ${teks ? mode : 'satu'}">${teks ? `<div class="hpbaca segmen kecil"><button class="${mode === 'baca' ? 'aktif' : ''}" data-m="baca">Bacaan</button><button class="${mode === 'jawab' ? 'aktif' : ''}" data-m="jawab">Soal ${q.no}</button></div><div class="stim tx"><small class="eyebrow">${e(s.judul)}</small><p>${e(s.stimulus)}</p></div>` : ''}
    <div class="soal">${s.audio ? `<div class="stim audio"><div><b>${e(s.judul)}</b> <small class="m">${s.butir.length > 1 ? `soal ${s.butir[0].no}–${s.butir.at(-1).no}` : ''}</small></div><button class="tombol-dengar" id="pl"></button><small class="m">Satu kali putar. Audio berjalan menurut jam server.</small></div>` : ''}
      <div class="soal-kepala"><span class="soal-no">Soal ${q.no} <small>dari ${D.length}</small></span><button class="btn hantu kecil ${ragu.has(q.id) ? 'ragu-aktif' : ''}" id="rg">${ik('bendera')}${ragu.has(q.id) ? 'Ditandai ragu' : 'Tandai ragu'}</button></div>
      <p class="soal-q">${s.part === 'S2' ? '<small>Choose the underlined part that is not correct.</small>' : ''}${teksSoal(q, s.part)}</p>
      <div class="opsi-daftar">${q.opsi.map((o, i) => `<button class="opsi" data-i="${i}" aria-pressed="${q.pilih === i}"><i>${'ABCD'[i]}</i><span>${e(o)}</span><kbd>${'ABCD'[i]}</kbd></button>`).join('')}</div></div></main>
    <footer class="kaki-uj"><button class="btn kedua" id="mu" ${kini ? '' : 'disabled'} aria-label="Soal sebelumnya">${ik('kiri')}</button><div class="peta-soal">${D.map((d, i) => `<button data-n="${i}" class="${d.q.pilih != null ? 'ada' : ''} ${ragu.has(d.q.id) ? 'ragu' : ''}" aria-current="${i === kini}" aria-label="Soal ${i + 1}">${i + 1}</button>`).join('')}</div>${kini < D.length - 1 ? `<button class="btn utama" id="ma">Lanjut ${ik('panah')}</button>` : k.serentak ? '' : '<button class="btn utama" id="tt">Tutup bagian</button>'}</footer></div>`;
    tanda(); tandaAudio(); detak();
    const pilih = i => { q.pilih = i; tunda[q.id] = q.pilih; simpan.set('tunda.' + k.id, tunda); gambar(); kirim(); };
    $$('.opsi', app).forEach(b => b.onclick = () => pilih(+b.dataset.i));
    $$('[data-n]', app).forEach(b => b.onclick = () => { kini = +b.dataset.n; mode = datar()[kini].s === s ? mode : 'baca'; gambar(); });
    $$('[data-m]', app).forEach(b => b.onclick = () => { mode = b.dataset.m; gambar(); });
    $('#rg').onclick = () => { ragu.has(q.id) ? ragu.delete(q.id) : ragu.add(q.id); simpan.set('ragu.' + k.id, [...ragu]); gambar(); };
    $('.peta-soal [aria-current=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    if ($('#mu')) $('#mu').onclick = () => { kini--; gambar(); };
    if ($('#ma')) $('#ma').onclick = () => { if (datar()[kini + 1].s !== s) mode = 'baca'; kini++; gambar(); };
    if ($('#tt')) $('#tt').onclick = coba(async () => { const b = $('#tt'), kos = D.filter(d => d.q.pilih == null).length; if (b.dataset.y !== '1') { b.dataset.y = '1'; b.textContent = kos ? `${kos} kosong. Tetap tutup?` : 'Yakin? Tidak bisa kembali'; b.classList.replace('utama', 'bahaya'); return; } await kirim(); if (Object.keys(tunda).length) throw new Error('Masih ada jawaban yang belum terkirim.'); terapkan(await post('/api/ujian/maju', { id: k.id, bagian: k.blok.bagian })); });
    gambar.pilih = pilih;
    if (s.audio) tombolAudio(s);
  }
  function tombolAudio(s) {
    const b = $('#pl'); if (!b) return; const aktif = auSet === s.id && au && !au.selesai;
    b.disabled = aktif || s.habis || (auSet && auSet !== s.id && au && !au.selesai); b.classList.toggle('main', !!aktif);
    b.innerHTML = `${ik(aktif ? 'dengar' : 'putar')}<span><b>${aktif ? 'Sedang diputar' : s.habis ? 'Audio sudah diputar' : s.diputar ? 'Lanjutkan audio' : 'Putar audio'}</b><small>${aktif ? 'Dengarkan sampai selesai' : 'Satu kali putar'}</small></span>${aktif ? '<span class="gelombang"><i></i><i></i><i></i><i></i><i></i></span>' : ''}`;
    b.onclick = coba(async () => {
      b.disabled = true;
      try {
        const lama = s.diputar && !s.gagalAwal, r = await post('/api/ujian/putar', { id: k.id, set: s.id }); s.diputar = r.mulai;
        konteks ||= new (window.AudioContext || window.webkitAudioContext)(); await konteks.resume();
        if (!Gudang.seg[s.id]) { mulaiUnduh([s.id]); await Gudang.janji[s.id]; }
        if (!blobs[s.id]) blobs[s.id] = await konteks.decodeAudioData(await bukaAudio(s.id, r.kunci));
        const buf = blobs[s.id], lewat = lama ? (server() - s.diputar) / 1000 : 0; if (lewat >= buf.duration) { s.habis = true; return; }
        const a = konteks.createBufferSource(); a.buffer = buf; a.connect(konteks.destination);
        a.onended = () => { a.selesai = true; if (auSet === s.id) { s.habis = true; au = null; auSet = null; if ($('#pl')) gambar(); } };
        a.start(0, lewat); au = a; auSet = s.id; s.gagalAwal = false;
      } catch (x) { if (!au) s.gagalAwal = true; throw x; } finally { tombolAudio(s); }
    });
  }
  function detak() { const x = k.jadwal.find(y => y.bagian === k.blok?.bagian), j = $('#jam'); if (!x || !j) return; const d = Math.max(0, Math.ceil((x.tutup - server()) / 1000)); j.querySelector('b').textContent = `${Math.floor(d / 60)}:${String(d % 60).padStart(2, '0')}`; j.className = 'uj-jam' + (d <= 60 ? ' x' : d <= 300 ? ' hampir' : ''); if (!d && !detak.s) { detak.s = 1; segar().finally(() => setTimeout(() => detak.s = 0, 1500)); } }
  const kel = () => post('/api/ujian/peristiwa', { id: k.id, jenis: document.hidden ? 'keluar' : 'kembali' }).catch(() => {});
  const tombolK = ev => { if (ev.target.closest('input,textarea') || !k.blok || k.selesai) return; const m = { a: 0, b: 1, c: 2, d: 3 }[ev.key.toLowerCase()]; if (m != null && gambar.pilih) gambar.pilih(m); else if (ev.key === 'ArrowRight') $('#ma')?.click(); else if (ev.key === 'ArrowLeft') $('#mu')?.click(); };
  document.addEventListener('visibilitychange', kel); addEventListener('keydown', tombolK);
  const t1 = setInterval(detak, 500), t2 = setInterval(kirim, 4000), t3 = setInterval(segar, 20000);
  S.bersih = () => { [t1, t2, t3].forEach(clearInterval); document.removeEventListener('visibilitychange', kel); removeEventListener('keydown', tombolK); henti(); blobs = {}; Gudang.seg = {}; Gudang.janji = {}; S.perangkat = null; S.bersih = null; };
  terapTunda(); gambar(); mulaiUnduh(k.unduh);
}
