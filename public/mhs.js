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
    <section class="kartu gelap sorot naik k7" style="--i:1">
      <div class="kartu-kepala"><span class="eyebrow terang">${ik('sertifikat')}Skor terakhir</span>${akhir ? `<span class="m terang">${e(akhir.nama)} · ${tglP(akhir.selesai)}</span>` : ''}</div>
      ${h ? `<div class="skor-utama"><div class="cincin-skor">${cincin((h.total - lo) / (hi - lo), { r: 62, tebal: 10, kelas: 'terang' })}<div><b data-hitung="${h.total}">${h.total}</b><small>${persen ? 'dari 100' : '310–677'}</small></div></div>
        <div class="skor-ket"><span class="jenjang-lencana">${ik('ombak')}${e(h.level || 'Belum ditetapkan')}</span><p>Galat baku ±${h.galat}. ${h.dekatBatas.length ? `Dekat batas ${e(h.dekatBatas.join(', '))}; baca bersama galatnya.` : berikut ? `<b>${kurang} poin</b> lagi menuju ${e(berikut.nama)}.` : 'Jenjang tertinggi tercapai.'}</p>
        <div class="bagian3">${['L', 'S', 'R'].map((b, j) => { const x = h.bagian[b], p = x.n ? x.x / x.n : 0; return `<div><span>${NB[b]}<b>${x.skala == null ? '–' : Math.round(x.skala)}</b></span><i style="--p:${p};--i:${j}"></i><small>${x.x}/${x.n} benar</small></div>`; }).join('')}</div></div></div>
        ${berikut && i >= 0 ? `<div class="menuju"><span>Menuju <b>${e(berikut.nama)}</b></span><span>${h.total} / ${berikut.min}</span><i style="--p:${Math.max(0, Math.min(1, (h.total - lv[i].min) / (berikut.min - lv[i].min)))}"></i></div>` : ''}
        <p class="catatan-kaki">${e(akhir.skema.nama)}${akhir.skema.disahkan ? '' : ' · skema belum disahkan'} · bukan skor TOEFL® resmi${akhir.contoh ? ' · <b>sesi contoh</b>, jangan dipakai untuk keputusan' : ''}</p>`
      : `<div class="kosong-gelap">${ik('bendera', 'besar')}<div><h3 class="h2">Belum ada skor</h3><p>Ikuti tes penempatan dengan kode sesi dari Unit Bahasa. Hasilnya menentukan titik awal Anda di peta.</p></div></div>
        <ol class="alur-tirta">${[['bendera', 'Tes', 'Tes penempatan struktur ITP: Listening, Structure, Reading.'], ['peta', 'Refleksi', 'Peta menunjukkan keterampilan yang kuat dan yang lemah.'], ['latih', 'Instruksi', 'Latihan harian dimulai dari keterampilan terlemah, diulang berjarak.'], ['ombak', 'Tingkat', 'Naik jenjang dari Mata Air sampai Samudra.'], ['sertifikat', 'Atestasi', 'Sertifikat institusi yang dapat diperiksa keasliannya.']].map(([i2, t2, s2], j) => `<li style="--i:${j}"><span>${ik(i2)}</span><b>${t2}</b><small>${s2}</small></li>`).join('')}</ol>`}
    </section>
    <section class="kartu naik k5" style="--i:2">
      <div class="kartu-kepala"><h2 class="h3">${ik('petir')}${berjalan ? 'Lanjutkan ujian' : 'Masuk ruang ujian'}</h2>${berjalan ? cip('sedang berjalan', 'emas') : ''}</div>
      ${berjalan ? `<p class="m">${e(berjalan.nama)} belum selesai. Masukkan lagi kode sesinya.</p>` : '<p class="m">Masukkan enam huruf kode sesi dari pengawas.</p>'}
      <form id="fu" class="tumpuk">
        <label class="kode-kotak"><span class="sr">Kode sesi</span><input name="kode" id="ksesi" maxlength="6" required autocapitalize="characters" autocomplete="off" spellcheck="false" inputmode="text">${'<i></i>'.repeat(6)}</label>
        <div class="pilih-alat" role="radiogroup" aria-label="Perangkat">${[['komputer', 'Komputer kampus'], ['laptop', 'Laptop pribadi'], ['hp', 'Handphone']].map(([v, t]) => `<label><input type="radio" name="perangkat" value="${v}" ${(hp ? v === 'hp' : v === 'komputer') ? 'checked' : ''}>${ik(v)}<span>${t}</span></label>`).join('')}</div>
        <label class="ruas ruang-isi" id="ruangK" hidden><span>${ik('kunci')}Kode ruang (4 angka di layar pengawas)</span><input class="in kode-ruang" name="ruang" inputmode="numeric" maxlength="4" autocomplete="off" pattern="[0-9]{4}"></label>
        <button class="btn utama besar">${ik('panah')}Masuk ruang ujian</button>
        <p class="m kecil">${ik('info')}Dicatat: jam jawaban dan berapa kali halaman ditinggalkan. Kamera dan mikrofon tidak dipakai.</p>
      </form>
    </section>
    <section class="kartu naik k8 klik" style="--i:3" data-ke="#/peta">
      <div class="kartu-kepala"><h2 class="h3">${ik('peta')}Perjalanan jenjang</h2><a href="#/peta" class="tautan">Buka peta ${ik('panah')}</a></div>
      ${jalurJenjang(lv.length ? lv : NAMA_J.map((n, j) => ({ nama: 'Tirta ' + (j + 1) + ' · ' + n })), i)}
      <div class="wil-ringkas">${['L', 'S', 'R'].map((b, j) => { const a = d.terampil.filter(x => BAG(x.k) === b), c = s => a.filter(x => tingkat(x) === s).length, ada = a.filter(x => x.n), rata = ada.length ? ada.reduce((s, x) => s + x.b, 0) / Math.max(1, ada.reduce((s, x) => s + x.n, 0)) : 0;
        return `<div style="--i:${j}"><span class="bag-lencana ${b}">${b}</span><div class="min"><b>${NBP[b]}</b><small>${c('kuat')} kuat · ${c('tumbuh')} berkembang · ${c('lemah')} lemah · ${c('kabut')} belum</small></div><span class="bar-mini"><i style="--p:${rata}"></i></span></div>`; }).join('')}</div>
    </section>
    <section class="kartu naik k4" style="--i:4">
      <div class="kartu-kepala"><h2 class="h3">${ik('latih')}Latihan</h2>${d.jatuh ? cip(d.jatuh + ' jatuh tempo', 'emas') : ''}</div>
      <div class="latih-ring">${cincin(akurasi, { r: 38, tebal: 8 })}<div><b data-hitung="${Math.round(akurasi * 100)}">0</b><small>% tepat</small></div></div>
      <div class="angka-kecil"><div><b data-hitung="${d.latih.soal}">0</b><small>soal dicoba</small></div><div><b data-hitung="${d.latih.coba}">0</b><small>kali menjawab</small></div></div>
      <a href="#/latihan" class="btn kedua penuh">${ik('putar')}${d.jatuh ? 'Ulang yang jatuh tempo' : 'Mulai latihan'}</a>
    </section>
    <section class="kartu naik k6" style="--i:5"><div class="kartu-kepala"><h2 class="h3">${ik('awas')}Perlu dikuatkan</h2><a class="tautan" href="#/peta">Semua ${ik('panah')}</a></div>
      ${lemah.length ? `<ul class="daftar-lemah">${lemah.map(x => `<li><span class="titik-t ${tingkat(x)}"></span><span class="min"><b>${e(pendek(x.k))}</b><small>${NB[BAG(x.k)]} · ${x.n < 3 ? 'data sedikit' : Math.round(x.kuasa * 100) + '% dikuasai'}</small></span><span class="bar-mini"><i style="--p:${x.kuasa}"></i></span><a class="btn kedua kecil" href="#/latihan?k=${encodeURIComponent(x.k)}">Latih</a></li>`).join('')}</ul>` : kosong('peta', 'Peta masih berkabut', 'Terisi sesudah ujian atau latihan pertama.')}
    </section>
    <section class="kartu naik k6" style="--i:6"><div class="kartu-kepala"><h2 class="h3">${ik('riwayat')}Riwayat terakhir</h2><a class="tautan" href="#/riwayat">Semua ${ik('panah')}</a></div>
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
function jalurJenjang(lv, i) {
  const n = lv.length, w = 100 / (n - 1 || 1);
  return `<div class="jenjang-jalur" style="--n:${n};--capai:${Math.max(0, i) / (n - 1 || 1)}"><div class="jj-garis"><i></i></div>${lv.map((l, j) => `<div class="jj-titik ${j < i ? 'lalu' : j === i ? 'kini' : ''}" style="left:${j * w}%"><span class="jj-bulat">${j === i ? ik('bendera') : j < i ? ik('centang') : j + 1}</span><b>${e(String(l.nama).split('·').pop().trim())}</b><small>${l.min != null ? '≥ ' + l.min : ''}</small></div>`).join('')}${i < 0 ? '<span class="jj-mulai">Mulai di sini</span>' : ''}</div>`;
}

// ---------- peta kemampuan: sungai jenjang membelah tiga wilayah keterampilan
const WIL = { L: { cx: 255, cy: 160, rx: 215, ry: 108, t: 'Listening' }, S: { cx: 255, cy: 432, rx: 215, ry: 104, t: 'Structure' }, R: { cx: 865, cy: 300, rx: 200, ry: 205, t: 'Reading' } };
const SUNGAI_D = 'M560 18C520 80 610 120 585 180S500 260 540 320 640 390 600 450 560 520 560 560';
const ST = [[560, 18], [585, 180], [540, 320], [600, 450], [560, 556]];
function letak(arr, w) { // letakkan simpul berbaris rapi di dalam elips wilayah
  const n = arr.length, kol = n <= 3 ? n : Math.ceil(Math.sqrt(n * 1.6)), bar = Math.ceil(n / kol);
  return arr.map((x, j) => {
    const r = Math.floor(j / kol), dlm = r === bar - 1 ? n - r * kol : kol, c = j - r * kol;
    const lx = w.rx * (kol > 3 ? 1.32 : 1.1), ly = w.ry * (bar > 2 ? 1.2 : 1);
    return { ...x, x: w.cx + (dlm > 1 ? (c / (dlm - 1) - .5) * lx * Math.min(1, dlm / kol + .15) : 0), y: w.cy - 8 + (bar > 1 ? (r / (bar - 1) - .5) * ly : 0) };
  });
}
function hlmPeta(app, d, pilihAwal) {
  const { lv, i, berikut, kurang } = posisi(d), lvl = lv.length ? lv : NAMA_J.map((n, j) => ({ nama: 'Tirta ' + (j + 1) + ' · ' + n }));
  const grup = { L: [], S: [], R: [] }; for (const x of d.terampil) grup[BAG(x.k)].push(x);
  const simpul = Object.entries(grup).flatMap(([b, a]) => letak(a.sort((p, q) => p.k.localeCompare(q.k)), WIL[b]));
  const hitung = s => simpul.filter(x => tingkat(x) === s).length;
  const isi = `<div class="kepala-hal naik"><div><p class="eyebrow">${ik('peta')}Peta kemampuan</p><h1 class="h1">Wilayah yang sudah dan belum Anda kuasai</h1>
    <p class="m">Sungai di tengah adalah jalur jenjang Anda. Setiap titik adalah satu keterampilan ITP; warnanya menunjukkan penguasaan dari ujian dan latihan.</p></div>
    <div class="legenda">${['kuat', 'tumbuh', 'lemah', 'kabut'].map(s => `<span><i class="titik-t ${s}"></i>${TK[s]} <b>${hitung(s)}</b></span>`).join('')}</div></div>
  <div class="peta-tata">
    <section class="kartu peta-kanvas naik" style="--i:1"><svg viewBox="0 0 1100 570" class="peta-svg" role="img" aria-label="Peta keterampilan">
      <defs><pattern id="kontur" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="#C9BFAE" opacity=".55"/></pattern>
      <radialGradient id="wl" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#FFFEFB"/><stop offset="1" stop-color="#F3EEE4"/></radialGradient>
      <linearGradient id="air" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9CC6D5"/><stop offset="1" stop-color="#1D6580"/></linearGradient></defs>
      <rect width="1100" height="570" fill="url(#kontur)"/>
      ${Object.entries(WIL).map(([b, w], j) => `<g class="wilayah" style="--i:${j}"><ellipse cx="${w.cx}" cy="${w.cy}" rx="${w.rx + 18}" ry="${w.ry + 14}" class="wil-pantai"/><ellipse cx="${w.cx}" cy="${w.cy}" rx="${w.rx}" ry="${w.ry}" class="wil-darat" fill="url(#wl)"/>
        ${[.78, .56].map(f => `<ellipse cx="${w.cx}" cy="${w.cy}" rx="${w.rx * f}" ry="${w.ry * f}" class="wil-kontur"/>`).join('')}
        <text x="${w.cx}" y="${w.cy - w.ry - 20}" class="wil-nama" text-anchor="middle">${w.t}</text></g>`).join('')}
      <path d="${SUNGAI_D}" class="sungai-tepi"/><path d="${SUNGAI_D}" class="sungai-air"/><path d="${SUNGAI_D}" class="sungai-arus"/>
      <path d="M0 540C120 520 260 560 400 540S700 520 820 545 1000 530 1100 545V570H0Z" class="laut"/>
      ${ST.map(([x, y], j) => `<g class="st ${j < i ? 'lalu' : j === i ? 'kini' : ''}" style="--i:${j}"><circle cx="${x}" cy="${y}" r="15" class="st-luar"/><circle cx="${x}" cy="${y}" r="8" class="st-dalam"/>
        <text x="${x + 24}" y="${y + 4}" class="st-nama">${e(String(lvl[j]?.nama || '').split('·').pop().trim())}${lvl[j]?.min != null ? ` · ≥${lvl[j].min}` : ''}</text></g>`).join('')}
      ${(() => { const [x, y] = ST[Math.max(0, i)]; return `<g class="pin" transform="translate(${x} ${y})"><circle r="22" class="pin-denyut"/><path d="M0-12a12 12 0 0 1 12 12c0 9-12 22-12 22S-12 9-12 0A12 12 0 0 1 0-12z" transform="translate(0 -30)" class="pin-badan"/><circle cy="-30" r="4.5" fill="#fff"/><text y="-52" text-anchor="middle" class="pin-teks">${i < 0 ? 'Mulai' : 'Anda'}</text></g>`; })()}
      ${simpul.map((x, j) => { const t = tingkat(x), r = 18 + Math.min(8, x.n * .5); return `<g class="simpul ${t}" data-k="${e(x.k)}" tabindex="0" role="button" aria-label="${e(x.k)}, ${TK[t]}" style="--i:${j}" transform="translate(${x.x.toFixed(1)} ${x.y.toFixed(1)})">
        <circle r="${r + 7}" class="s-cincin"/><circle r="${r}" class="s-badan"/>${t !== 'kabut' ? `<circle r="${r}" class="s-isi" style="--p:${x.kuasa}" pathLength="100" transform="rotate(-90)"/>` : ''}<text y="4.5" text-anchor="middle" class="s-angka">${x.n < 3 ? '?' : Math.round(x.kuasa * 100)}</text>
        <text y="${r + 18}" text-anchor="middle" class="s-label">${e(pendek(x.k))}</text></g>`; }).join('')}
    </svg>
    <div class="peta-alat"><span>${ik('info')}Klik titik untuk rincian. Angka = persen dikuasai.</span></div></section>
    <aside class="peta-sisi">
      <section class="kartu naik" style="--i:2" id="rinci"></section>
      <section class="kartu naik" style="--i:3"><div class="kartu-kepala"><h2 class="h3">${ik('ombak')}Jenjang</h2></div>
        ${i < 0 ? '<p class="m">Belum ada skor resmi. Ikuti tes penempatan agar pin Anda berpindah dari Mata Air.</p>' : `<p class="m">Anda di <b>${e(lv[i].nama)}</b>.${berikut ? ` Perlu <b>${kurang}</b> poin lagi menuju ${e(berikut.nama)}.` : ' Jenjang tertinggi.'}</p>`}
        <ol class="tangga">${lvl.map((l, j) => `<li class="${j < i ? 'lalu' : j === i ? 'kini' : ''}"><span>${j + 1}</span><b>${e(String(l.nama).split('·').pop().trim())}</b><small>${l.min != null ? '≥ ' + l.min : ''}</small></li>`).join('')}</ol></section>
    </aside></div>`;
  app.innerHTML = kerangka({ nav: NAV, aktif: 'peta', judul: '<span class="m">Peta kemampuan</span>', isi });
  pasangKerangka();
  const rinci = k => {
    const x = simpul.find(s => s.k === k) || simpul.slice().sort((a, z) => (tingkat(a) === 'kabut') - (tingkat(z) === 'kabut') || a.kuasa - z.kuasa)[0];
    $$('.simpul').forEach(g => g.classList.toggle('dipilih', g.dataset.k === x?.k));
    if (!x) { $('#rinci').innerHTML = kosong('peta', 'Belum ada keterampilan', 'Bank soal belum berisi soal yang siap.'); return; }
    const t = tingkat(x), saran = { kabut: 'Data masih sedikit. Kerjakan beberapa soal agar peta tidak menebak.', lemah: 'Mulai dari soal tingkat rendah, baca pembahasannya, lalu ulangi sesuai jadwal.', tumbuh: 'Hampir stabil. Ulangi soal jatuh tempo dan naikkan tingkat kesulitan.', kuat: 'Pertahankan dengan pengulangan berjarak; fokuskan waktu ke wilayah lain.' }[t];
    $('#rinci').innerHTML = `<div class="kartu-kepala"><span class="cip ${t}">${TK[t]}</span><small class="m">${NBP[BAG(x.k)]}</small></div>
      <h2 class="h2">${e(pendek(x.k))}</h2><div class="rinci-angka">${cincin(x.kuasa, { r: 34, tebal: 8, kelas: t })}<div><b>${x.n < 3 ? '–' : Math.round(x.kuasa * 100) + '%'}</b><small>${x.b} benar dari ${x.n} soal</small></div></div>
      <p class="m">${saran}</p><a class="btn utama penuh" href="#/latihan?k=${encodeURIComponent(x.k)}">${ik('latih')}Latih keterampilan ini</a>`;
    $('#rinci').classList.remove('segar'); void $('#rinci').offsetWidth; $('#rinci').classList.add('segar');
  };
  $$('.simpul').forEach(g => { g.onclick = () => rinci(g.dataset.k); g.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); rinci(g.dataset.k); } }; });
  rinci(pilihAwal);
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
