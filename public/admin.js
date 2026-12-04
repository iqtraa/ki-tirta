// Ki-Tirta: konsol pengelola. Dua peran: super admin (semua) dan admin (operasional).
import { $, $$, e, S, simpan, get, post, ambilBiner, coba, isian, kabar, ik, tgl, tglP, jamP, lalu, NB, NBP, PART, inisial, kerangka, pasangKerangka, hidupkan, cincin, kosong, cip, laci, tanya, bisa } from './inti.js';
import { rute } from './app.js';

const AKSI = { 'masuk': 'Masuk', 'bank-tulis': 'Menulis set soal', 'bank-ubah': 'Mengubah set soal', 'bank-siap': 'Menyatakan set siap', 'bank-tolak': 'Menolak set', 'bank-revisi': 'Mengembalikan set untuk revisi', 'bank-audio': 'Mengunggah audio', 'skema-usul': 'Mengusulkan skema', 'skema-sah': 'Mengesahkan skema', 'sesi-buat': 'Membuat sesi', 'peserta-impor': 'Mengimpor peserta', 'tambah-waktu': 'Menambah waktu', 'pindah-perangkat': 'Memindahkan perangkat', 'catatan-berat': 'Mencatat kejadian', 'catatan-selesai': 'Menyelesaikan catatan', 'sertifikat-usul': 'Mengusulkan sertifikat', 'sertifikat-terbit': 'Menerbitkan sertifikat', 'sertifikat-tolak': 'Menolak usulan sertifikat', 'sertifikat-cabut': 'Mencabut sertifikat', 'akun-buat': 'Membuat akun', 'akun-ubah': 'Mengubah akun', 'ttd-ubah': 'Mengubah penanda tangan', 'isi-contoh': 'Mengisi data contoh' };
const STATUS = { draf: ['Menunggu telaah', 'emas'], revisi: ['Dikembalikan', 'bata'], siap: ['Siap', 'ok'], tolak: ['Ditolak', 'redup'] };
const TARGET = { A: 30, B: 8, C: 12, S1: 15, S2: 25, R: 50 };
const TERAMPIL = ['Listening: gagasan utama', 'Listening: detail', 'Listening: inferensi', 'Listening: saran', 'Structure: klausa relatif', 'Structure: klausa adverbial', 'Structure: inversi', 'Structure: perbandingan', 'Written: kesesuaian subjek', 'Written: kesejajaran', 'Written: bentuk kata', 'Written: bentuk kata kerja', 'Reading: gagasan utama', 'Reading: detail', 'Reading: kosakata', 'Reading: rujukan', 'Reading: inferensi'];
const avatar = (n, c = '') => `<span class="avatar ${c}">${e(inisial(n))}</span>`;
const lokal = t => new Date(t - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
let D = null; // ringkas terakhir
const ui = { bank: { q: '', bag: '', st: '', kol: '', pilih: null }, pantau: { f: 'semua', q: '' } };

export async function halAdmin(app, h) {
  const [, , hal = 'ringkasan', arg] = h.split('?')[0].split('/');
  D = await get('/api/staf/ringkas');
  S.diri.kuasa = D.saya.kuasa; simpan.set('diri', S.diri);
  const saya = D.saya.id, draLain = D.bank.filter(b => b.status === 'draf' && b.penulis !== saya).length, buka = D.sesi.filter(s => s.keadaan === 'buka').length;
  const NAV = [
    { id: 'ringkasan', h: '#/a/ringkasan', t: 'Ringkasan', ik: 'ringkasan', bawah: 1 },
    { id: 'bank', h: '#/a/bank', t: 'Bank soal', ik: 'bank', g: 'Soal', k: 'bank.lihat', bawah: 1, n: D.bank.filter(b => b.status === 'revisi' && b.penulis === saya).length || 0 },
    { id: 'telaah', h: '#/a/telaah', t: 'Telaah', ik: 'telaah', g: 'Soal', k: 'bank.telaah', bawah: 1, n: draLain },
    { id: 'sesi', h: '#/a/sesi', t: 'Sesi & pantau', ik: 'sesi', g: 'Ujian', k: 'sesi.awas', bawah: 1, n: buka },
    { id: 'peserta', h: '#/a/peserta', t: 'Peserta', ik: 'peserta', g: 'Ujian', k: 'peserta.kelola' },
    { id: 'skema', h: '#/a/skema', t: 'Skema nilai', ik: 'skema', g: 'Mutu & hasil', n: bisa('skema.sah') ? D.skema.filter(k => k.status === 'usul' && k.pengusul !== saya).length : 0 },
    { id: 'sertifikat', h: '#/a/sertifikat', t: 'Sertifikat', ik: 'sertifikat', g: 'Mutu & hasil', k: 'sertifikat.usul', bawah: 1, n: D.sertifikat.usul || 0 },
    { id: 'analitik', h: '#/a/analitik', t: 'Analitik', ik: 'analitik', g: 'Mutu & hasil', k: 'analitik' },
    { id: 'audit', h: '#/a/audit', t: 'Rantai audit', ik: 'audit', g: 'Tata kelola', k: 'audit' },
    { id: 'akun', h: '#/a/akun', t: 'Akun & peran', ik: 'akun', g: 'Tata kelola' },
    { id: 'integrasi', h: '#/a/integrasi', t: 'Google & suara', ik: 'ombak', g: 'Tata kelola', k: 'akun', n: D.sinkron && !D.sinkron.ok ? 1 : 0 },
  ].filter(n => !n.k || bisa(n.k));
  const H = { ringkasan: hRingkasan, bank: hBank, telaah: hTelaah, sesi: hSesi, pantau: hPantau, peserta: hPeserta, skema: hSkema, sertifikat: hSertifikat, analitik: hAnalitik, audit: hAudit, akun: hAkun, integrasi: hIntegrasi };
  const f = H[hal] || hRingkasan, aktif = hal === 'pantau' ? 'sesi' : hal;
  const judul = NAV.find(n => n.id === aktif)?.t || 'Ringkasan';
  const kanan = `<span class="peran-cip ${D.saya.peran}">${ik(D.saya.peran === 'super' ? 'kunci' : 'tanda')}${D.saya.peran === 'super' ? 'Super admin' : 'Admin'}</span>`;
  app.innerHTML = kerangka({ nav: NAV, aktif, judul: `<span class="remah"><span class="m">Konsol</span>${ik('panah')}<b>${e(judul)}</b></span>`, isi: '<div id="hal"></div>', kanan });
  pasangKerangka();
  await f($('#hal'), arg);
  hidupkan($('#hal'));
}
const muat = () => rute();

// ================= RINGKASAN
async function hRingkasan(w) {
  const saya = D.saya.id, siapUjian = Object.entries(TARGET).reduce((a, [k, n]) => a + Math.min(n, D.tersedia[k] || 0), 0);
  const sert = bisa('sertifikat.usul') ? await get('/api/staf/sertifikat') : { daftar: [], calon: [] };
  const tugas = [];
  if (bisa('bank.telaah')) for (const b of D.bank.filter(b => b.status === 'draf' && b.penulis !== saya).slice(0, 4)) tugas.push(['telaah', `Telaah “${b.judul}”`, `${PART[b.part]} · ${b.n} soal · ditulis ${b.penulisNama}`, `#/a/telaah/${b.id}`, 'Telaah']);
  for (const b of D.bank.filter(b => b.status === 'revisi' && b.penulis === saya)) tugas.push(['ubah', `Perbaiki “${b.judul}”`, `Dikembalikan ${b.penelaahNama || ''}: ${b.catatan || ''}`, `#/a/bank/${b.id}`, 'Perbaiki']);
  if (bisa('skema.sah')) for (const k of D.skema.filter(k => k.status === 'usul' && k.pengusul !== saya)) tugas.push(['skema', `Sahkan skema “${k.nama}”`, `Diusulkan ${k.pengusulNama}`, '#/a/skema', 'Tinjau']);
  if (bisa('sertifikat.terbit')) { const n = sert.daftar.filter(c => c.status === 'usul' && c.pengusul !== saya).length; if (n) tugas.push(['sertifikat', `${n} sertifikat menunggu terbit`, 'Perlu nomor berita acara pengesahan Ketua Unit Bahasa dan Direktur', '#/a/sertifikat', 'Terbitkan']); }
  { const n = sert.calon.filter(c => !c.halangan.length).length; if (n) tugas.push(['bendera', `${n} hasil siap diusulkan menjadi sertifikat`, 'Formulir penuh, skema sah, sesi berpengawas', '#/a/sertifikat', 'Usulkan']); }
  for (const s of D.sesi.filter(s => s.keadaan === 'buka' && !s.contoh)) tugas.push(['sesi', `Sesi berlangsung: ${s.nama}`, `${s.jumlah} peserta · tutup ${jamP(s.tutup)}`, `#/a/pantau/${s.id}`, 'Pantau']);
  const kpi = [
    ['bank', 'Soal ujian siap', `<b data-hitung="${siapUjian}">0</b><small>/140</small>`, '', `${Math.round(siapUjian / 1.4)}% satu formulir`],
    ['telaah', 'Menunggu telaah', `<b data-hitung="${D.bank.filter(b => b.status === 'draf').length}">0</b><small>set</small>`, '', `${D.bank.filter(b => b.status === 'revisi').length} dikembalikan`],
    ['sesi', 'Sesi berlangsung', `<b data-hitung="${D.sesi.filter(s => s.keadaan === 'buka').length}">0</b><small>sesi</small>`, '', `${D.sesi.filter(s => s.keadaan === 'akan').length} terjadwal`],
    ['sertifikat', 'Sertifikat terbit', `<b data-hitung="${D.sertifikat.terbit || 0}">0</b><small>lembar</small>`, '', `${D.sertifikat.usul || 0} menunggu pengesahan`],
  ];
  w.innerHTML = `<div class="kepala-hal naik"><div><p class="eyebrow">${new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p><h1 class="h1">Halo, ${e(D.saya.nama)}</h1><p class="m">${tugas.length ? `Ada <b>${tugas.length} hal</b> yang menunggu Anda.` : 'Tidak ada yang menunggu Anda. Bank soal adalah pekerjaan terbesar saat ini.'}</p></div>
    <div class="baris">${bisa('bank.tulis') ? `<a class="btn kedua" href="#/a/bank/baru">${ik('tambah')}Tulis set</a>` : ''}${bisa('sesi.kelola') ? `<a class="btn utama" href="#/a/sesi/baru">${ik('sesi')}Buat sesi</a>` : ''}</div></div>
  <div class="kpi-baris">${kpi.map(([i, t, v, c, s], j) => `<div class="kpi kartu naik sorot" style="--i:${j}"><div class="kpi-ikon">${ik(i)}</div><div class="kpi-isi"><small>${t}</small><div class="kpi-nilai">${v}</div><small class="m">${s}</small></div>${c}</div>`).join('')}</div>
  <div class="dasbor">
    <section class="kartu k7 naik" style="--i:4"><div class="kartu-kepala"><h2 class="h3">${ik('petir')}Perlu tindakan Anda</h2>${cip(tugas.length + ' tugas', tugas.length ? 'emas' : 'ok')}</div>
      ${tugas.length ? `<ul class="tugas">${tugas.slice(0, 8).map(([i, t, s, h, b], j) => `<li style="--i:${j}"><span class="tugas-ikon">${ik(i)}</span><span class="min"><b>${e(t)}</b><small>${e(s)}</small></span><a class="btn kedua kecil" href="${h}">${b}${ik('panah')}</a></li>`).join('')}</ul>` : kosong('centang', 'Semua beres', 'Tugas pemeriksaan dari rekan akan muncul di sini.')}
    </section>
    <section class="kartu k5 naik" style="--i:5"><div class="kartu-kepala"><h2 class="h3">${ik('bank')}Kesiapan formulir 50/40/50</h2><a class="tautan" href="#/a/bank">Bank ${ik('panah')}</a></div>
      <div class="siap-daftar">${Object.entries(TARGET).map(([k, n], j) => { const a = D.tersedia[k] || 0; return `<div class="siap ${a >= n ? 'penuh' : ''}" style="--i:${j}"><span>${PART[k]}</span><b>${a}<small>/${n}</small></b><i style="--p:${Math.min(1, a / n)}"></i></div>`; }).join('')}</div>
      <p class="m kecil">Sertifikasi memerlukan satu formulir penuh. Agar soal tidak cepat bocor, targetkan dua sampai tiga kali lipat.</p>
    </section>
    ${bisa('audit') ? `<section class="kartu k7 naik" style="--i:6"><div class="kartu-kepala"><h2 class="h3">${ik('riwayat')}Kegiatan terbaru</h2><a class="tautan" href="#/a/audit">Rantai audit ${ik('panah')}</a></div>
      <ul class="umpan-giat">${D.kegiatan.map(a => `<li>${avatar(a.aktorNama, 'kecil')}<span class="min"><b>${e(a.aktorNama)}</b> ${e((AKSI[a.aksi] || a.aksi).toLowerCase())}</span><small class="m">${lalu(a.jam)}</small></li>`).join('')}</ul></section>` : ''}
    <section class="kartu k5 naik" style="--i:7"><div class="kartu-kepala"><h2 class="h3">${ik('sesi')}Sesi</h2><a class="tautan" href="#/a/sesi">Semua ${ik('panah')}</a></div>
      ${D.sesi.length ? `<ul class="sesi-mini">${D.sesi.slice(0, 4).map(s => `<li><span class="status-titik ${s.keadaan}"></span><span class="min"><b>${e(s.nama)}</b><small>${e(s.tujuan)} · ${tglP(s.mulai)}</small></span><span class="m">${s.selesaiN}/${s.jumlah}</span></li>`).join('')}</ul>` : kosong('sesi', 'Belum ada sesi', '')}
    </section>
  </div>`;
}

// ================= BANK SOAL: daftar + rincian berdampingan
async function hBank(w, arg) {
  if (arg === 'baru') { ui.bank.pilih = null; setTimeout(() => editor(), 0); }
  else if (arg) ui.bank.pilih = arg;
  const b = D.bank, hit = s => b.filter(x => x.status === s).length;
  w.innerHTML = `<div class="kepala-hal naik"><div><p class="eyebrow">${ik('bank')}Bank soal</p><h1 class="h1">${b.length} set, ${b.reduce((a, x) => a + x.n, 0)} soal</h1><p class="m">Satuan bank adalah set: satu bacaan atau audio beserta seluruh soalnya. Penulis membuat draf, orang lain menelaah.</p></div>
    ${bisa('bank.tulis') ? `<button class="btn utama" id="tulis">${ik('tambah')}Tulis set baru</button>` : ''}</div>
  <div class="ringkas-status naik" style="--i:1">${Object.entries(STATUS).map(([k, [t, c]]) => `<button class="rs ${c} ${ui.bank.st === k ? 'aktif' : ''}" data-st="${k}"><b>${hit(k)}</b><span>${t}</span></button>`).join('')}<button class="rs ${!ui.bank.st ? 'aktif' : ''}" data-st=""><b>${b.length}</b><span>Semua</span></button></div>
  <div class="belah naik" style="--i:2">
    <section class="kartu belah-kiri"><div class="alat"><label class="cari">${ik('cari')}<input class="in" id="bq" placeholder="Cari judul atau penulis" value="${e(ui.bank.q)}"></label>
      <div class="cips">${[['', 'Semua'], ['L', 'Listening'], ['S', 'Structure'], ['R', 'Reading']].map(([v, t]) => `<button class="cip-pilih ${ui.bank.bag === v ? 'aktif' : ''}" data-bag="${v}">${t}</button>`).join('')}<select class="in kecil" id="bk"><option value="">Semua kolam</option><option value="ujian" ${ui.bank.kol === 'ujian' ? 'selected' : ''}>Ujian</option><option value="latihan" ${ui.bank.kol === 'latihan' ? 'selected' : ''}>Latihan</option></select></div></div>
      <ul class="daftar-set" id="ds"></ul></section>
    <section class="kartu belah-kanan" id="rinci"></section></div>`;
  const gambarDaftar = () => {
    const q = ui.bank.q.toLowerCase(), a = b.filter(x => (!ui.bank.bag || x.bagian === ui.bank.bag) && (!ui.bank.st || x.status === ui.bank.st) && (!ui.bank.kol || x.kolam === ui.bank.kol) && (!q || (x.judul + ' ' + x.penulisNama + ' ' + x.part).toLowerCase().includes(q)));
    $('#ds').innerHTML = a.length ? a.map((x, j) => `<li><button class="set-baris ${ui.bank.pilih === x.id ? 'aktif' : ''}" data-id="${x.id}" style="--i:${Math.min(j, 12)}"><span class="bag-lencana ${x.bagian}">${x.part}</span><span class="min"><b>${e(x.judul)}</b><small>${x.n} soal · ${x.kolam} · ${e(x.penulisNama)}${x.bagian === 'L' && !x.audio ? ' · <em class="bata">tanpa audio</em>' : ''}</small></span>${cip(STATUS[x.status][0], STATUS[x.status][1])}</button></li>`).join('') : `<li>${kosong('cari', 'Tidak ada set', 'Ubah saringan atau kata kunci.')}</li>`;
    $$('[data-id]', $('#ds')).forEach(x => x.onclick = () => { ui.bank.pilih = x.dataset.id; history.replaceState(null, '', '#/a/bank/' + x.dataset.id); $$('.set-baris').forEach(y => y.classList.toggle('aktif', y === x)); rinci(); });
  };
  const rinci = coba(async () => {
    const r = $('#rinci'); if (!ui.bank.pilih) { r.innerHTML = kosong('lihat', 'Pilih satu set', 'Rincian soal, kunci, audio, dan riwayat telaah tampil di sini.'); return; }
    r.innerHTML = '<div class="pemuat"></div>';
    const s = await get('/api/staf/bank?id=' + encodeURIComponent(ui.bank.pilih)), milik = s.penulis === D.saya.id;
    const bolehUbah = ['draf', 'revisi'].includes(s.status) && (milik || bisa('bank.telaah')) && bisa('bank.tulis');
    r.innerHTML = `<div class="rinci-kepala"><div><div class="baris kecil"><span class="bag-lencana ${s.bagian}">${s.part}</span>${cip(STATUS[s.status][0], STATUS[s.status][1])}${cip(s.kolam)}</div><h2 class="h2">${e(s.judul)}</h2><small class="m">${PART[s.part]} · ditulis ${e(s.penulisNama)}${s.penelaahNama ? ' · ditelaah ' + e(s.penelaahNama) : ''}</small></div>
      <div class="baris">${bolehUbah ? `<button class="btn kedua" id="ubah">${ik('ubah')}Ubah</button>` : ''}${s.status === 'draf' && !milik && bisa('bank.telaah') ? `<a class="btn utama" href="#/a/telaah/${s.id}">${ik('telaah')}Telaah</a>` : ''}</div></div>
      ${s.status === 'revisi' && s.catatan ? `<div class="sorotan bata">${ik('awas')}<div><b>Catatan penelaah</b><p>${e(s.catatan)}</p></div></div>` : ''}
      ${s.bagian === 'L' ? `<div class="audio-baris">${s.audio ? `<audio controls preload="none" id="au"></audio>` : '<span class="bata">'+ik('awas')+'Belum ada audio. Set listening tidak dapat dinyatakan siap tanpa audio.</span>'}${['draf', 'revisi'].includes(s.status) && bisa('bank.tulis') ? `${D.mesin ? `<button class="btn utama kecil" id="bau">${ik('dengar')}${s.audio ? 'Buat ulang' : 'Buat'} audio dari naskah</button>` : ''}<label class="btn kedua kecil">${ik('unggah')}Unggah rekaman<input type="file" accept=".wav,.mp3" id="fau" hidden></label>` : ''}</div>${s.audioInfo ? `<small class="m audio-asal">${e(s.audioInfo.asal || '')} · ${Math.round(s.audioInfo.ukuran / 1024)} KB${s.audioInfo.drive ? ` · <a class="tautan" href="${e(s.audioInfo.drive)}" target="_blank" rel="noopener">arsip Drive</a>` : ''}</small>` : ''}` : ''}
      ${s.stimulus ? `<details class="stim-lipat" ${s.bagian === 'R' ? 'open' : ''}><summary>${s.bagian === 'L' ? 'Naskah audio' : 'Bacaan'}</summary><p class="stim-teks">${e(s.stimulus)}</p></details>` : ''}
      <ol class="butir-daftar">${s.butir.map(q => `<li><p class="butir-q">${e(q.teks)}</p><ul class="butir-opsi">${q.opsi.map((o, i) => `<li class="${i === q.kunci ? 'kunci' : ''}"><i>${'ABCD'[i]}</i>${e(o)}${i === q.kunci ? ik('centang') : ''}</li>`).join('')}</ul><div class="baris kecil">${cip(q.terampil)}${cip('tingkat ' + q.jenjang)}</div>${q.bahas ? `<small class="m">${e(q.bahas)}</small>` : ''}</li>`).join('')}</ol>
      ${s.riwayat.length ? `<details class="riwayat-lipat"><summary>Riwayat (${s.riwayat.length})</summary><ul class="umpan-giat">${s.riwayat.map(a => `<li>${avatar(a.aktorNama, 'kecil')}<span class="min"><b>${e(a.aktorNama)}</b> ${e((AKSI[a.aksi] || a.aksi).toLowerCase())}${a.data.catatan ? `: “${e(a.data.catatan)}”` : ''}</span><small class="m">${tgl(a.jam)}</small></li>`).join('')}</ul></details>` : ''}`;
    if ($('#au')) { const f = await fetch('/api/audio/' + encodeURIComponent(s.id), { headers: { authorization: 'Bearer ' + S.diri.token } }); if (f.ok) $('#au').src = URL.createObjectURL(await f.blob()); }
    if ($('#ubah')) $('#ubah').onclick = () => editor(s);
    if ($('#bau')) $('#bau').onclick = coba(async () => { const b = $('#bau'), tulis = t => { b.innerHTML = `<span class="pemuat kecil"></span>${t}`; }; b.disabled = true; tulis('Membuat audio…'); try { kabar(`Audio dibuat: ${await buatAudioSet(s.id, m => tulis(teksSuara(m)))}.`); muat(); } finally { b.disabled = false; b.innerHTML = ik('dengar') + 'Buat ulang audio dari naskah'; } });
    if ($('#fau')) $('#fau').onchange = coba(async () => { const f = $('#fau').files[0]; if (!f) return; const asal = await tanya('Asal audio', [['asal', 'Dari mana audio ini?', 'pilih', [['rekaman tim Unit Bahasa', 'Rekaman tim Unit Bahasa'], ['suara sintetis', 'Suara sintetis dari aplikasi lain'], ['sumber lain berizin', 'Sumber lain berizin']]]], { tombol: 'Unggah' }); if (!asal) return; const u = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); }); await post('/api/staf/audio', { id: s.id, data: u.split(',')[1], asal: asal.asal }); kabar('Audio tersimpan.'); muat(); });
  });
  if (!ui.bank.pilih || !b.some(x => x.id === ui.bank.pilih)) ui.bank.pilih = (b.find(x => x.status === 'revisi' && x.penulis === D.saya.id) || b.find(x => x.status === 'draf') || b[0])?.id || null;
  gambarDaftar(); rinci();
  $('#bq').oninput = ev => { ui.bank.q = ev.target.value; gambarDaftar(); };
  $('#bk').onchange = ev => { ui.bank.kol = ev.target.value; gambarDaftar(); };
  $$('[data-bag]').forEach(x => x.onclick = () => { ui.bank.bag = x.dataset.bag; $$('[data-bag]').forEach(y => y.classList.toggle('aktif', y === x)); gambarDaftar(); });
  $$('[data-st]').forEach(x => x.onclick = () => { ui.bank.st = x.dataset.st; $$('[data-st]').forEach(y => y.classList.toggle('aktif', y === x)); gambarDaftar(); });
  if ($('#tulis')) $('#tulis').onclick = () => editor();
}

// ================= SUARA PIPER: dibuat di peramban staf (gratis, tanpa Google). Satu tugas berjalan pada satu waktu.
let pekerjaSuara = null, antreSuara = Promise.resolve();
function piper(pesan, kabarkan) {
  const jalan = () => new Promise((ok, no) => {
    pekerjaSuara ||= new Worker('/piper-kerja.js', { type: 'module' });
    pekerjaSuara.onmessage = ({ data: m }) => { if (m.jenis === 'kabar') return kabarkan?.(m); if (m.jenis === 'galat') no(new Error(m.pesan)); else ok(m); };
    pekerjaSuara.onerror = () => { pekerjaSuara = null; no(new Error('Pembuat suara gagal dimuat. Pakai Chrome atau Edge versi terbaru.')); };
    pekerjaSuara.postMessage(pesan);
  });
  const p = antreSuara.then(jalan, jalan); antreSuara = p.catch(() => {}); return p;
}
const teksSuara = m => m.tahap === 'unduh' ? `Mengunduh suara ${Math.round(m.n / 1e6)}/${Math.round(m.total / 1e6)} MB` : m.tahap === 'muat' ? 'Menyiapkan suara…' : m.tahap === 'ucap' ? `Membuat suara ${m.n}/${m.total}` : 'Menyimpan audio…';
const keBase64 = async blob => { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
async function audioPiper(badan, kabarkan) {
  const x = await post('/api/staf/audio/siaran', badan);
  const r = await piper({ jenis: 'buat', urutan: x.urutan, pilih: x.pilih, laju: x.laju }, kabarkan);
  return { asal: x.asal, mp3: new Blob([r.mp3], { type: 'audio/mpeg' }), detik: r.detik };
}
// audio untuk set yang sudah tersimpan; mengembalikan ringkasan untuk kabar
async function buatAudioSet(id, kabarkan) {
  if (D.mesin !== 'piper') { const x = await post('/api/staf/audio/buat', { id }); return `${Math.round(x.ukuran / 1024)} KB, ${x.mesin}`; }
  const a = await audioPiper({ id }, kabarkan); kabarkan?.({ tahap: 'simpan' });
  await post('/api/staf/audio', { id, data: await keBase64(a.mp3), asal: 'suara buatan: ' + a.asal });
  return `${Math.round(a.mp3.size / 1024)} KB, ${Math.round(a.detik)} detik, ${a.asal}`;
}
const contohSuara = async (naskah, soal, kabarkan) => D.mesin !== 'piper' ? ambilBiner('/api/staf/audio/coba', { naskah, soal }) : (await audioPiper({ naskah, soal }, kabarkan)).mp3;
const namaMesin = m => m === 'google' ? 'Google Text-to-Speech' : m === 'windows' ? 'Suara Windows (lokal)' : 'Piper, gratis, dibuat di peramban ini';
const namaSuara = id => { const [, n, q] = String(id).split('-'); return (n || id).replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()) + (q === 'low' ? ' (ringan)' : ''); };

// Penyunting set: kiri isian bertab per soal, kanan pratinjau seperti yang dilihat peserta
function editor(s) {
  const soal = s ? s.butir.map(q => ({ teks: q.teks, opsi: q.opsi.slice(), kunci: q.kunci, terampil: q.terampil, jenjang: q.jenjang, bahas: q.bahas })) : [{ teks: '', opsi: ['', '', '', ''], kunci: 0, terampil: '', jenjang: 2, bahas: '' }];
  const set = { part: s ? s.bagian + '/' + s.part : 'S/S1', kolam: s?.kolam || 'ujian', judul: s?.judul || '', asal: '', stimulus: s?.stimulus || '', oto: true };
  let aktif = -1;
  const d = laci({ judul: s ? 'Ubah set' : 'Tulis set baru', sub: s ? `Disimpan kembali sebagai draf dan ditelaah ulang oleh orang lain.` : 'Draf baru masuk antrean telaah. Anda tidak dapat menelaah tulisan sendiri.', lebar: 1180,
    isi: `<div class="penyunting"><div class="py-kiri"><nav class="py-tab" id="pt"></nav><div id="py"></div></div><aside class="py-kanan"><p class="eyebrow">${ik('lihat')}Pratinjau peserta</p><div id="pv" class="pratinjau"></div></aside></div>`,
    kaki: `<span class="m" id="pyk"></span><button class="btn kedua" data-tutup>Batal</button><button class="btn utama" id="pys">${ik('centang')}Simpan draf</button>` });
  const tab = () => { $('#pt', d).innerHTML = `<button class="${aktif < 0 ? 'aktif' : ''}" data-t="-1">${ik('info')}Set</button>${soal.map((q, i) => `<button class="${aktif === i ? 'aktif' : ''} ${q.teks && q.opsi.every(Boolean) && q.terampil ? 'lengkap' : ''}" data-t="${i}">Soal ${i + 1}</button>`).join('')}${soal.length < 15 ? `<button data-t="tambah" title="Tambah soal">${ik('tambah')}</button>` : ''}`;
    $$('[data-t]', d).forEach(b => b.onclick = () => { if (b.dataset.t === 'tambah') { soal.push({ teks: '', opsi: ['', '', '', ''], kunci: 0, terampil: soal.at(-1)?.terampil || '', jenjang: 2, bahas: '' }); aktif = soal.length - 1; } else aktif = +b.dataset.t; panel(); }); };
  const S2 = () => set.part === 'S/S2';
  const panel = () => {
    tab(); const p = $('#py', d);
    if (aktif < 0) {
      p.innerHTML = `<div class="kisi2"><label class="ruas"><span>Part</span><select class="in" data-s="part">${Object.entries({ 'L/A': PART.A, 'L/B': PART.B, 'L/C': PART.C, 'S/S1': PART.S1, 'S/S2': PART.S2, 'R/R': PART.R }).map(([v, t]) => `<option value="${v}" ${set.part === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label class="ruas"><span>Kolam</span><span class="segmen kecil penuh" id="kol">${['ujian', 'latihan'].map(v => `<button type="button" class="${set.kolam === v ? 'aktif' : ''}" data-kol="${v}">${v === 'ujian' ? 'Ujian (rahasia)' : 'Latihan (terbuka)'}</button>`).join('')}</span></label>
        <label class="ruas"><span>Judul</span><input class="in" data-s="judul" value="${e(set.judul)}" placeholder="mis. Short dialogue: laboratorium"></label>
        <label class="ruas"><span>Asal soal</span><input class="in" data-s="asal" value="${e(set.asal)}" placeholder="tulisan sendiri / adaptasi dari ..." list="asal"><datalist id="asal"><option value="tulisan sendiri"><option value="adaptasi tim Unit Bahasa"><option value="impor dari bank tim"></datalist></label></div>
        <label class="ruas"><span>${set.part.startsWith('L') ? 'Naskah audio (disimpan untuk penelaah dan pembahasan; tidak tampil saat ujian)' : set.part === 'R/R' ? 'Bacaan' : 'Bacaan (kosongkan untuk Structure)'}</span><textarea class="in tinggi" data-s="stimulus" placeholder="${set.part.startsWith('L') ? 'Man: Excuse me, where are the engineering books?\nWoman: They are on the second floor.' : ''}">${e(set.stimulus)}</textarea></label>
        ${set.part.startsWith('L') ? `<div class="studio"><div class="studio-kepala"><b>${ik('dengar')}Studio suara</b><small class="m">${namaMesin(D.mesin)}</small></div>
          <ol class="giliran" id="gl"></ol><div id="sr"></div>
          <div class="baris"><button type="button" class="btn kedua kecil" id="dgr" ${D.mesin ? '' : 'disabled'}>${ik('putar')}Dengarkan contoh</button>
          <label class="cek-kecil"><input type="checkbox" id="otoA" ${!D.mesin ? 'disabled' : set.oto ? 'checked' : ''}> Buat audio otomatis saat disimpan</label></div>
          <p class="m kecil">Tulis satu giliran per baris: <code>Man: ...</code>, <code>Woman: ...</code>, atau <code>Narrator: ...</code>. Pertanyaan tiap soal dibacakan narator di akhir, seperti ITP.${D.mesin === 'piper' ? ' Pertama kali di peramban ini, model suara diunduh sekali (±190 MB) lalu tersimpan.' : ''}</p></div>` : ''}
        <button class="btn kedua" id="kesoal">Lanjut ke soal ${ik('panah')}</button>`;
      if ($('#otoA', p)) $('#otoA', p).onchange = ev => { set.oto = ev.target.checked; };
      $$('[data-s]', p).forEach(i => i.oninput = () => { set[i.dataset.s] = i.value; if (i.dataset.s === 'part') panel(); else { pv(); if (i.dataset.s === 'stimulus') periksaN(); } });
      if ($('#gl', p)) { periksaN(); $('#dgr', p).onclick = coba(async () => { const b = $('#dgr', p), tulis = t => { b.innerHTML = `<span class="pemuat kecil"></span>${t}`; }; b.disabled = true; tulis('Menyusun suara…'); try { putarContoh(await contohSuara(set.stimulus, soal.map(q => q.teks).filter(Boolean), m => tulis(teksSuara(m)))); } finally { b.disabled = false; b.innerHTML = ik('putar') + 'Dengarkan contoh'; } }); }
      $$('[data-kol]', p).forEach(b => b.onclick = () => { set.kolam = b.dataset.kol; $$('[data-kol]', p).forEach(y => y.classList.toggle('aktif', y === b)); });
      $('#kesoal', p).onclick = () => { aktif = 0; panel(); };
    } else {
      const q = soal[aktif];
      p.innerHTML = `<label class="ruas"><span>Pertanyaan ${S2() ? '<small class="m">tandai empat bagian dengan [A]kata [B]kata [C]kata [D]kata</small>' : ''}</span><textarea class="in" data-q="teks" rows="3">${e(q.teks)}</textarea></label>
        <div class="opsi-sunting">${q.opsi.map((o, i) => `<label class="os ${q.kunci === i ? 'kunci' : ''}"><input type="radio" name="kunci" value="${i}" ${q.kunci === i ? 'checked' : ''} aria-label="Jadikan ${'ABCD'[i]} kunci"><i>${'ABCD'[i]}</i><input class="in" data-o="${i}" value="${e(o)}" placeholder="Pilihan ${'ABCD'[i]}"><span class="os-tanda">${ik('centang')}kunci</span></label>`).join('')}</div>
        <p class="m kecil">Klik huruf untuk menjadikannya kunci. Empat pilihan harus berbeda.</p>
        <div class="kisi2"><label class="ruas"><span>Keterampilan</span><input class="in" data-q="terampil" list="ktr" value="${e(q.terampil)}"><datalist id="ktr">${TERAMPIL.map(x => `<option value="${x}">`).join('')}</datalist></label>
        <label class="ruas"><span>Tingkat kesulitan</span><span class="segmen kecil penuh">${[1, 2, 3, 4, 5].map(v => `<button type="button" class="${q.jenjang === v ? 'aktif' : ''}" data-j="${v}">${v}</button>`).join('')}</span></label></div>
        <label class="ruas"><span>Pembahasan (tampil di latihan)</span><input class="in" data-q="bahas" value="${e(q.bahas)}"></label>
        <div class="baris antara"><button class="btn hantu bata" id="hapus" ${soal.length < 2 ? 'disabled' : ''}>${ik('tutup')}Hapus soal ini</button><span class="baris">${aktif > 0 ? `<button class="btn kedua" data-geser="-1">${ik('kiri')}</button>` : ''}${aktif < soal.length - 1 ? `<button class="btn kedua" data-geser="1">${ik('panah')}</button>` : ''}</span></div>`;
      $$('[data-q]', p).forEach(i => i.oninput = () => { q[i.dataset.q] = i.value; pv(); tab(); });
      $$('[data-o]', p).forEach(i => i.oninput = () => { q.opsi[+i.dataset.o] = i.value; pv(); tab(); });
      $$('[name=kunci]', p).forEach(i => i.onchange = () => { q.kunci = +i.value; $$('.os', p).forEach((l, j) => l.classList.toggle('kunci', j === q.kunci)); pv(); });
      $$('[data-j]', p).forEach(b => b.onclick = () => { q.jenjang = +b.dataset.j; $$('[data-j]', p).forEach(y => y.classList.toggle('aktif', y === b)); });
      $$('[data-geser]', p).forEach(b => b.onclick = () => { aktif += +b.dataset.geser; panel(); });
      $('#hapus', p).onclick = () => { soal.splice(aktif, 1); aktif = Math.min(aktif, soal.length - 1); panel(); };
    }
    pv();
  };
  let tP, contohAu;
  const periksaN = () => { clearTimeout(tP); tP = setTimeout(coba(async () => {
    const gl = $('#gl', d); if (!gl) return; const r = await post('/api/staf/naskah/periksa', { part: set.part.split('/')[1], naskah: set.stimulus });
    gl.innerHTML = r.giliran.length ? r.giliran.map(x => `<li class="${x.suara}"><span class="suara-cip">${x.suara === 'wanita' ? 'Wanita' : x.suara === 'narator' ? 'Narator' : 'Pria'}</span><span class="min"><b>${e(x.siapa)}</b> ${e(x.teks.slice(0, 120))}${x.teks.length > 120 ? '…' : ''}</span></li>`).join('') : '<li class="m kecil">Naskah belum ada.</li>';
    $('#sr', d).innerHTML = r.saran.map(x => `<p class="sorotan emas">${ik('info')}<span>${e(x)}</span></p>`).join('');
  }), 350); };
  const putarContoh = blob => { contohAu?.pause(); contohAu = new Audio(URL.createObjectURL(blob)); contohAu.play(); };
  d.addEventListener('close', () => contohAu?.pause());
  const pv = () => {
    const i = Math.max(0, aktif), q = soal[i], L = set.part.startsWith('L');
    let t = e(q.teks); if (S2()) 'ABCD'.split('').forEach((h, j) => { const o = e(q.opsi[j]); if (o) t = t.replace(`[${h}]${o}`, `<u>${o}</u><sup>${h}</sup>`); });
    $('#pv', d).innerHTML = `${L ? `<div class="tombol-dengar kecil">${ik('putar')}<span><b>Putar audio</b><small>Satu kali putar</small></span></div>` : set.stimulus ? `<div class="stim kecil"><p>${e(set.stimulus.slice(0, 700))}${set.stimulus.length > 700 ? '…' : ''}</p></div>` : ''}
      <small class="m">Soal ${i + 1} dari ${soal.length}</small><p class="soal-q kecil">${S2() ? '<small>Choose the underlined part that is not correct.</small>' : ''}${t || '<span class="m">Pertanyaan tampil di sini</span>'}</p>
      ${q.opsi.map((o, j) => `<div class="opsi ${j === q.kunci ? 'benar' : ''}"><i>${'ABCD'[j]}</i><span>${e(o) || '<span class="m">…</span>'}</span></div>`).join('')}`;
    const lengkap = soal.filter(q => q.teks && q.opsi.every(Boolean) && q.terampil).length; $('#pyk', d).textContent = `${lengkap}/${soal.length} soal lengkap`;
  };
  $('#pys', d).onclick = coba(async () => {
    const [bagian, part] = set.part.split('/');
    const r = await post('/api/staf/bank', { id: s?.id, bagian, part, kolam: set.kolam, judul: set.judul, asal: set.asal || (s ? 'revisi' : ''), stimulus: set.stimulus, butir: soal.map(q => ({ ...q, opsi: q.opsi.map(x => x.trim()) })) });
    if (bagian === 'L' && set.oto && D.mesin && set.stimulus.trim()) {
      const tulis = t => { $('#pys', d).innerHTML = `<span class="pemuat kecil"></span>${t}`; }; tulis('Membuat audio…');
      try { kabar(`Draf dan audio tersimpan (${await buatAudioSet(r.id, m => tulis(teksSuara(m)))}).`); }
      catch (z) { kabar('Draf tersimpan, tetapi audio gagal dibuat: ' + z.message, 'x'); }
    } else kabar(s ? 'Perubahan tersimpan sebagai draf.' : 'Draf tersimpan dan masuk antrean telaah.');
    (r.saran || []).forEach(x => kabar(x, 'x'));
    d.tutup(); ui.bank.pilih = r.id; location.hash = '#/a/bank/' + r.id; muat();
  });
  panel();
}

// ================= TELAAH: antrean | pratinjau | lembar keputusan
const CEK = [['kunci', 'Kunci tunggal dan benar'], ['pengecoh', 'Pengecoh masuk akal, tidak ada yang juga benar'], ['bahasa', 'Bahasa Inggris wajar dan bebas salah ketik'], ['terampil', 'Keterampilan dan tingkat sesuai isi'], ['format', 'Format mengikuti part ITP'], ['bias', 'Tidak bias, tidak menyinggung, tidak bocor dari sumber publik']];
async function hTelaah(w, arg) {
  const saya = D.saya.id, antre = D.bank.filter(b => b.status === 'draf' && b.penulis !== saya), milik = D.bank.filter(b => b.status === 'draf' && b.penulis === saya).length;
  const pilih = antre.find(b => b.id === arg) || antre[0];
  w.innerHTML = `<div class="kepala-hal naik"><div><p class="eyebrow">${ik('telaah')}Telaah soal</p><h1 class="h1">${antre.length ? `${antre.length} set menunggu telaah Anda` : 'Antrean telaah kosong'}</h1><p class="m">Tulisan Anda sendiri tidak muncul di sini${milik ? ` (${milik} set Anda menunggu rekan)` : ''}. Pembuat dan pemeriksa selalu dua orang berbeda.</p></div></div>
  ${antre.length ? `<div class="telaah-tata naik" style="--i:1">
    <aside class="kartu tl-antre"><p class="eyebrow">Antrean</p><ul>${antre.map(b => `<li><a href="#/a/telaah/${b.id}" class="set-baris ${b.id === pilih.id ? 'aktif' : ''}"><span class="bag-lencana ${b.bagian}">${b.part}</span><span class="min"><b>${e(b.judul)}</b><small>${b.n} soal · ${e(b.penulisNama)} · ${b.ubah ? lalu(b.ubah) : ''}</small></span></a></li>`).join('')}</ul></aside>
    <section class="kartu tl-pratinjau" id="tp"><div class="pemuat"></div></section>
    <aside class="kartu tl-putus"><p class="eyebrow">Lembar telaah</p><form id="ft" class="tumpuk">
      <ul class="cek-daftar">${CEK.map(([k, t]) => `<li><label><input type="checkbox" name="${k}"><span class="kotak">${ik('centang')}</span>${t}</label></li>`).join('')}</ul>
      <div class="cek-maju"><i style="--p:0"></i><small id="ckn">0/${CEK.length} diperiksa</small></div>
      <label class="ruas"><span>Catatan untuk penulis</span><textarea class="in" name="catatan" placeholder="Wajib bila dikembalikan atau ditolak. Sebut nomor soal."></textarea></label>
      <button type="button" class="btn utama penuh" data-v="siap" disabled>${ik('centang')}Nyatakan siap</button>
      <div class="kisi2"><button type="button" class="btn kedua" data-v="revisi">${ik('ubah')}Kembalikan</button><button type="button" class="btn hantu bata" data-v="tolak">${ik('tutup')}Tolak</button></div>
      <p class="m kecil">Siap hanya bila keenam butir diperiksa. Set listening perlu audio.</p></form></aside></div>`
    : `<div class="kartu naik">${kosong('centang', 'Tidak ada yang perlu ditelaah', 'Draf dari rekan akan masuk ke sini. Sementara itu, periksa mutu soal di Analitik.', '<a class="btn kedua" href="#/a/analitik">Buka analitik</a>')}</div>`}`;
  if (!antre.length) return;
  const s = await get('/api/staf/bank?id=' + encodeURIComponent(pilih.id));
  $('#tp').innerHTML = `<div class="rinci-kepala"><div><div class="baris kecil"><span class="bag-lencana ${s.bagian}">${s.part}</span>${cip(s.kolam)}${cip(s.butir.length + ' soal')}</div><h2 class="h2">${e(s.judul)}</h2><small class="m">${PART[s.part]} · ditulis ${e(s.penulisNama)}</small></div></div>
    ${s.bagian === 'L' ? (s.audio ? '<audio controls preload="none" id="au" class="penuh"></audio>' : `<p class="sorotan bata">${ik('awas')}<span>Belum ada audio. Kembalikan ke penulis atau minta audio diunggah.</span></p>`) : ''}
    ${s.stimulus ? `<div class="stim kecil"><small class="eyebrow">${s.bagian === 'L' ? 'Naskah audio' : 'Bacaan'}</small><p>${e(s.stimulus)}</p></div>` : ''}
    <ol class="butir-daftar">${s.butir.map(q => `<li><p class="butir-q">${e(q.teks)}</p><ul class="butir-opsi">${q.opsi.map((o, i) => `<li class="${i === q.kunci ? 'kunci' : ''}"><i>${'ABCD'[i]}</i>${e(o)}${i === q.kunci ? ik('centang') : ''}</li>`).join('')}</ul><div class="baris kecil">${cip(q.terampil)}${cip('tingkat ' + q.jenjang)}</div>${q.bahas ? `<small class="m">Pembahasan: ${e(q.bahas)}</small>` : ''}</li>`).join('')}</ol>`;
  if ($('#au')) { const f = await fetch('/api/audio/' + encodeURIComponent(s.id), { headers: { authorization: 'Bearer ' + S.diri.token } }); if (f.ok) $('#au').src = URL.createObjectURL(await f.blob()); }
  const f = $('#ft'), cb = $$('input[type=checkbox]', f), perbarui = () => { const n = cb.filter(c => c.checked).length; $('.cek-maju i').style.setProperty('--p', n / CEK.length); $('#ckn').textContent = `${n}/${CEK.length} diperiksa`; $('[data-v=siap]', f).disabled = n < CEK.length; };
  cb.forEach(c => c.onchange = perbarui);
  $$('[data-v]', f).forEach(b => b.onclick = coba(async () => {
    const v = isian(f), cek = Object.fromEntries(CEK.map(([k]) => [k, !!v[k]]));
    await post('/api/staf/telaah', { id: s.id, putusan: b.dataset.v, catatan: v.catatan, cek });
    kabar({ siap: 'Set dinyatakan siap.', revisi: 'Set dikembalikan ke penulis.', tolak: 'Set ditolak.' }[b.dataset.v]); location.hash = '#/a/telaah'; muat();
  }));
}

// ================= SESI
const TUJ = { latihan: ['latih', 'Latihan', 'Formatif. Peserta boleh mengerjakan kapan saja dalam jendela sesi.'], penempatan: ['bendera', 'Penempatan', 'Menentukan jenjang awal kelas. Tidak menerbitkan sertifikat.'], sertifikat: ['sertifikat', 'Sertifikat', 'Serentak, berpengawas, isi formulir sama, skema harus sudah disahkan.'] };
async function hSesi(w, arg) {
  const st = { buka: ['Berlangsung', 'ok'], akan: ['Terjadwal', 'emas'], tutup: ['Selesai', 'redup'] };
  const kel = ['buka', 'akan', 'tutup'], siapN = Object.entries(TARGET).reduce((x, [k, n]) => x + Math.min(n, D.tersedia[k] || 0), 0);
  w.innerHTML = `<div class="kepala-hal naik"><div><p class="eyebrow">${ik('sesi')}Sesi & pengawasan</p><h1 class="h1">Sesi ujian</h1><p class="m">Satu server menampung hingga 150 peserta serentak. Kode sesi dibagikan pengawas di ruang ujian.</p></div>${bisa('sesi.kelola') ? `<button class="btn utama" id="bs">${ik('tambah')}Buat sesi</button>` : ''}</div>
  <div class="sesi-tata"><div class="sesi-utama">${kel.map(k => { const a = D.sesi.filter(s => s.keadaan === k); return a.length ? `<h2 class="sub-judul">${st[k][0]} <span class="m">${a.length}</span></h2><div class="kisi-sesi">${a.map((s, j) => `<article class="kartu sesi-kartu naik ${k}" style="--i:${j}">
    <div class="baris antara"><span class="status-pil ${st[k][1]}"><i></i>${st[k][0]}</span>${cip(TUJ[s.tujuan][1], s.tujuan === 'sertifikat' ? 'emas' : '')}</div>
    <h3 class="h3">${e(s.nama)}${s.contoh ? ' <small class="m">(contoh)</small>' : ''}</h3>
    <div class="kode-besar">${s.kode ? `<code>${e(s.kode)}</code><button class="btn hantu ikon kecil" data-salin="${e(s.kode)}" title="Salin kode">${ik('salin')}</button>` : '<code>••••••</code>'}</div>
    <dl class="ket-sesi"><div><dt>${ik('jam')}Jendela</dt><dd>${tgl(s.mulai)}<br>${tgl(s.tutup)}</dd></div><div><dt>${ik('komputer')}Perangkat</dt><dd>${s.perangkat.map(p => ik(p)).join('')}</dd></div></dl>
    <div class="maju-sesi"><span>${s.selesaiN}/${s.jumlah} selesai</span><i style="--p:${s.jumlah ? s.selesaiN / s.jumlah : 0}"></i></div>
    <a class="btn ${k === 'buka' ? 'utama' : 'kedua'} penuh" href="#/a/pantau/${s.id}">${ik('lihat')}${k === 'buka' ? 'Pantau langsung' : 'Buka pantauan'}</a></article>`).join('')}</div>` : ''; }).join('') || `<div class="kartu">${kosong('sesi', 'Belum ada sesi', 'Buat sesi pertama untuk latihan, penempatan, atau sertifikat.')}</div>`}</div>
  <aside class="sesi-sisi">
    <section class="kartu naik" style="--i:2"><div class="kartu-kepala"><h2 class="h3">${ik('bank')}Kesiapan formulir</h2><a class="tautan" href="#/a/bank">Bank ${ik('panah')}</a></div>
      <div class="rinci-angka">${cincin(siapN / 140, { r: 34, tebal: 8 })}<div><b>${siapN}/140</b><small class="m">soal ujian siap untuk 50/40/50</small></div></div>
      <div class="siap-mini">${Object.entries(TARGET).map(([k, n]) => `<span class="${(D.tersedia[k] || 0) >= n ? 'ok' : ''}">${k} ${D.tersedia[k] || 0}/${n}</span>`).join('')}</div></section>
    <section class="kartu naik" style="--i:3"><div class="kartu-kepala"><h2 class="h3">${ik('peserta')}Kapasitas</h2><a class="tautan" href="#/a/peserta">Peserta ${ik('panah')}</a></div>
      <div class="angka-kecil"><div><b>${D.peserta.length}</b><small>terdaftar</small></div><div><b>150</b><small>serentak maksimal</small></div></div>
      <p class="m kecil">Lebih dari 150 orang: bagi beberapa gelombang dengan formulir yang sama.</p></section>
    <section class="kartu naik" style="--i:4"><div class="kartu-kepala"><h2 class="h3">${ik('bendera')}Prosedur hari ujian</h2></div>
      <ol class="prosedur">${['Buka pantauan 15 menit sebelum mulai.', 'Tulis kode sesi di papan; peserta masuk dengan NIM dan kode pribadi.', 'Pengguna HP dan laptop pribadi duduk di barisan yang terlihat pengawas.', 'Ubin merah berarti halaman ditinggalkan: datangi, lalu catat bila perlu.', 'Perangkat mati: pakai Pindah perangkat. Jawaban tidak hilang.', 'Sesudah sesi ditutup, usulkan sertifikat dari menu Sertifikat.'].map(x => `<li>${x}</li>`).join('')}</ol></section>
  </aside></div>`;
  $$('[data-salin]').forEach(b => b.onclick = () => { navigator.clipboard?.writeText(b.dataset.salin); kabar('Kode disalin.'); });
  if ($('#bs')) $('#bs').onclick = buatSesi;
  if (arg === 'baru' && bisa('sesi.kelola')) buatSesi();
}
function buatSesi() {
  const siap = Object.entries(TARGET).map(([k, n]) => [k, D.tersedia[k] || 0, n]), cukup = siap.every(([, a, n]) => a >= n);
  const d = laci({ judul: 'Buat sesi', sub: 'Formulir 50/40/50 dirakit dari set berstatus siap di kolam ujian.', lebar: 640, isi: `<form id="fs" class="tumpuk">
    <div class="ruas"><span>Tujuan</span><div class="pilih-kartu">${Object.entries(TUJ).map(([v, [i, t, s]], j) => `<label><input type="radio" name="tujuan" value="${v}" ${j === 1 ? 'checked' : ''}><span>${ik(i)}<b>${t}</b><small>${s}</small></span></label>`).join('')}</div></div>
    <label class="ruas"><span>Nama sesi</span><input class="in" name="nama" required placeholder="mis. Tes penempatan TPKI angkatan 2026"></label>
    <label class="ruas"><span>Skema penilaian</span><select class="in" name="skema">${D.skema.map(k => `<option value="${k.id}">${e(k.nama)} · ${k.status === 'disahkan' ? 'disahkan' : 'usulan'}</option>`).join('')}</select></label>
    <div class="kisi2"><label class="ruas"><span>Dibuka</span><input class="in" type="datetime-local" name="mulai" value="${lokal(Date.now() + 10 * 6e4)}"></label><label class="ruas"><span>Ditutup</span><input class="in" type="datetime-local" name="tutup" value="${lokal(Date.now() + 10 * 6e4 + 150 * 6e4)}"></label></div>
    <div class="ruas"><span>Perangkat yang diizinkan</span><div class="pilih-alat">${[['komputer', 'Komputer kampus'], ['laptop', 'Laptop pribadi'], ['hp', 'Handphone']].map(([v, t]) => `<label><input type="checkbox" name="pr" value="${v}" checked>${ik(v)}<span>${t}</span></label>`).join('')}</div></div>
    <div class="sorotan ${cukup ? '' : 'bata'}">${ik(cukup ? 'centang' : 'awas')}<div><b>${cukup ? 'Bank soal cukup' : 'Bank soal belum cukup untuk 50/40/50'}</b><div class="siap-mini">${siap.map(([k, a, n]) => `<span class="${a >= n ? 'ok' : ''}">${k} ${a}/${n}</span>`).join('')}</div></div></div>
    <p class="m kecil">Jendela minimal 115 menit (35 + 25 + 55). Sesi sertifikat otomatis serentak dan berpengawas; hasilnya dibuka sesudah sesi ditutup.</p></form>`,
    kaki: `<button class="btn kedua" data-tutup>Batal</button><button class="btn utama" id="ok" ${cukup ? '' : 'disabled'}>${ik('centang')}Buat sesi</button>` });
  $('#ok', d).onclick = coba(async () => { const f = $('#fs', d); if (!f.reportValidity()) return; const v = isian(f); const r = await post('/api/staf/sesi', { ...v, mulai: +new Date(v.mulai), tutup: +new Date(v.tutup), perangkat: new FormData(f).getAll('pr') }); d.tutup(); kabar('Sesi dibuat. Kode ' + r.kode); location.hash = '#/a/pantau/' + r.id; });
}

// ================= PANTAU: dinding peserta, diperbarui tiap 8 detik
async function hPantau(w, id) {
  let data = null, tarik = 0;
  const kelas = p => p.selesai ? 'selesai' : (p.diLuar || p.catatan.some(c => !c.ket.startsWith('selesai:'))) ? 'perhatian' : p.keluar >= 3 ? 'waspada' : 'aktif';
  const LBL = { aktif: 'Mengerjakan', waspada: 'Sering keluar', perhatian: 'Perlu perhatian', selesai: 'Selesai' };
  const gambar = () => {
    const s = data.sesi, a = data.daftar, n = k => a.filter(p => kelas(p) === k).length, t = data.jamServer;
    const q = ui.pantau.q.toLowerCase(), f = ui.pantau.f, tampil = a.filter(p => (f === 'semua' || kelas(p) === f || (f === 'perhatian' && kelas(p) === 'waspada')) && (!q || (p.nama + p.nim).toLowerCase().includes(q)));
    const buka = t >= s.mulai && t < s.tutup;
    w.innerHTML = `<div class="kepala-hal"><div><a class="tautan" href="#/a/sesi">${ik('kiri')}Semua sesi</a><h1 class="h1">${e(s.nama)}</h1><p class="m">${e(TUJ[s.tujuan][1])} · ${tgl(s.mulai)} sampai ${jamP(s.tutup)} · ${s.perangkat.join(', ')}</p></div>
      <div class="baris"><div class="pantau-kode"><small>Kode sesi</small><code>${e(s.kode)}</code><button class="btn hantu ikon kecil" id="sk" title="Salin">${ik('salin')}</button></div>${data.ruang ? `<button class="pantau-kode ruang" id="rb" title="Tampilkan besar untuk proyektor"><small>Kode ruang</small><code id="rk">${data.ruang.kode}</code><i class="ruang-sisa" id="rs"></i></button>` : ''}</div></div>
    <div class="langsung ${buka ? 'hidup' : ''}"><i></i>${buka ? `Langsung · diperbarui tiap 8 detik · sesi tutup ${durasi(s.tutup - t)} lagi` : t < s.mulai ? `Belum dibuka · mulai ${tgl(s.mulai)}` : 'Sesi sudah ditutup'}</div>
    <div class="kpi-baris">${[['peserta', 'Hadir', a.length, `dari ${data.terdaftar} terdaftar`], ['petir', 'Mengerjakan', n('aktif') + n('waspada'), `${n('waspada')} sering keluar halaman`], ['centang', 'Selesai', n('selesai'), a.length ? Math.round(n('selesai') / a.length * 100) + '%' : '–'], ['awas', 'Perlu perhatian', n('perhatian'), 'halaman ditinggalkan atau ada catatan']].map(([i, l, v, s2], j) => `<div class="kpi kartu ${i === 'awas' && v ? 'bahaya' : ''}"><div class="kpi-ikon">${ik(i)}</div><div class="kpi-isi"><small>${l}</small><div class="kpi-nilai"><b>${v}</b></div><small class="m">${s2}</small></div></div>`).join('')}</div>
    <div class="alat kartu tipis"><label class="cari">${ik('cari')}<input class="in" id="pq" placeholder="Cari nama atau NIM" value="${e(ui.pantau.q)}"></label><div class="cips">${[['semua', 'Semua'], ['aktif', 'Mengerjakan'], ['perhatian', 'Perhatian'], ['selesai', 'Selesai']].map(([v, t2]) => `<button class="cip-pilih ${f === v ? 'aktif' : ''}" data-f="${v}">${t2}</button>`).join('')}</div></div>
    <div class="pantau-tata"><div>${tampil.length ? `<div class="dinding">${tampil.map(p => { const k = kelas(p); return `<button class="ubin ${k}" data-p="${p.id}">
      <span class="ubin-atas">${avatar(p.nama)}<span class="min"><b>${e(p.nama)}</b><small>${e(p.nim)} · ${e(p.prodi || '')}</small></span>${ik(p.perangkat)}</span>
      <span class="ubin-tengah">${cincin(p.n ? p.terjawab / p.n : 0, { r: 20, tebal: 5 })}<span><b>${p.terjawab}<small>/${p.n}</small></b><small>${p.selesai ? 'selesai ' + jamP(p.selesai) : p.blok ? NB[p.blok] + ' · ' + Math.ceil(p.sisa / 6e4) + ' mnt' : 'menunggu'}</small></span></span>
      <span class="ubin-bawah"><span class="status-pil kecil ${k}"><i></i>${LBL[k]}</span>${p.keluar ? `<span class="m">${ik('awas')}${p.keluar}× keluar</span>` : ''}${p.hasil?.total != null ? `<b class="angka">${p.hasil.total}</b>` : ''}</span></button>`; }).join('')}</div>`
      : `<div class="kartu">${kosong('peserta', a.length ? 'Tidak ada yang cocok' : 'Belum ada peserta masuk', a.length ? 'Ubah saringan.' : `Bagikan kode <b>${e(s.kode)}</b>. Ubin peserta muncul saat mereka masuk.`)}</div>`}</div>${sisiPantau(data, a)}</div>`;
    $('#sk').onclick = () => { navigator.clipboard?.writeText(s.kode); kabar('Kode disalin.'); };
    if ($('#rb')) $('#rb').onclick = () => { const d = laci({ judul: 'Kode ruang', sub: 'Tampilkan di proyektor. Peserta mengetiknya saat masuk; kode berganti tiap 30 detik sehingga kode sesi yang tersebar di luar ruangan tidak cukup untuk ikut ujian.', lebar: 900, isi: `<div class="ruang-besar"><small>${e(s.nama)}</small><code id="rkb">${ruang.kode}</code><i class="ruang-sisa" id="rsb"></i></div>`, kaki: `<button class="btn utama" id="lp">${ik('komputer')}Layar penuh</button>` }); $('#lp', d).onclick = () => $('.ruang-besar', d).requestFullscreen?.().catch(() => {}); };
    $('#pq').oninput = ev => { ui.pantau.q = ev.target.value; const c = ev.target.selectionStart; gambar(); const i = $('#pq'); i.focus(); i.setSelectionRange(c, c); };
    $$('[data-f]').forEach(b => b.onclick = () => { ui.pantau.f = b.dataset.f; gambar(); });
    $$('[data-p]').forEach(b => b.onclick = () => rinci(a.find(p => p.id === b.dataset.p)));
  };
  const rinci = p => {
    const terbuka = p.catatan.filter(c => !c.ket.startsWith('selesai:'));
    const d = laci({ judul: e(p.nama), sub: `${e(p.nim)} · ${e(p.prodi || '')} · ${e(p.perangkat)}`, lebar: 520, isi: `
      <div class="rinci-peserta">${cincin(p.n ? p.terjawab / p.n : 0, { r: 34, tebal: 8 })}<div><b>${p.terjawab}/${p.n} terjawab</b><small class="m">${p.selesai ? 'Selesai ' + tgl(p.selesai) : p.blok ? `Sedang di ${NB[p.blok]}, sisa ${Math.ceil(p.sisa / 6e4)} menit` : 'Menunggu bagian dibuka'}</small><small class="m">Jawaban terakhir ${p.terakhir ? jamP(p.terakhir) : '–'} · keluar halaman ${p.keluar}×${p.diLuar ? ' · <b class="bata">sedang di luar</b>' : ''}</small></div></div>
      ${Object.keys(p.tambahan).length ? `<p class="sorotan">${ik('jam')}<span>Tambahan waktu: ${Object.entries(p.tambahan).map(([b, m]) => `${NB[b]} +${m} mnt`).join(', ')}</span></p>` : ''}
      ${p.catatan.length ? `<div><p class="eyebrow">Catatan kejadian</p><ul class="umpan-giat">${p.catatan.map(c => `<li>${ik(c.ket.startsWith('selesai:') ? 'centang' : 'awas')}<span class="min">${e(c.ket)}</span><small class="m">${jamP(c.jam)}</small></li>`).join('')}</ul></div>` : ''}
      ${p.hasil ? `<div class="sorotan">${ik('sertifikat')}<span>Skor <b>${p.hasil.total ?? '–'}</b> · ${e(p.hasil.level || '')}</span></div>` : ''}
      ${p.halangan.length && data.sesi.tujuan === 'sertifikat' && p.selesai ? `<div class="sorotan bata">${ik('awas')}<div><b>Belum dapat disertifikatkan</b><ul>${p.halangan.map(h => `<li>${e(h)}</li>`).join('')}</ul></div></div>` : ''}
      <div class="aksi-grid">${!p.selesai ? `<button class="btn kedua" data-a="w">${ik('jam')}Tambah waktu</button><button class="btn kedua" data-a="l">${ik('hp')}Pindah perangkat</button>` : ''}<button class="btn kedua" data-a="c">${ik('bendera')}Catat kejadian</button>${terbuka.length && bisa('catatan.selesai') ? `<button class="btn kedua" data-a="cs">${ik('centang')}Selesaikan catatan</button>` : ''}${bisa('sertifikat.usul') && p.selesai && !p.halangan.length && !p.sertifikat ? `<button class="btn utama" data-a="u">${ik('sertifikat')}Usulkan sertifikat</button>` : ''}${p.sertifikat ? cip('Sertifikat: ' + p.sertifikat.status, 'ok') : ''}</div>` });
    const A = { w: ['Tambah waktu', [['bagian', 'Bagian', 'pilih', [['L', 'Listening'], ['S', 'Structure'], ['R', 'Reading']]], ['menit', 'Menit (1-60)', 'number'], ['alasan', 'Alasan (mis. akomodasi disabilitas)']], '/api/staf/tambah'], l: ['Pindah perangkat', [['alasan', 'Alasan']], '/api/staf/lepas', 'Perangkat lama terputus. Peserta masuk lagi di perangkat baru dengan kode sesi yang sama.'], c: ['Catat kejadian', [['ket', 'Apa yang terjadi?', 'area']], '/api/staf/catat', 'Catatan terbuka menahan sertifikat sampai diselesaikan.'], cs: ['Selesaikan catatan', [['ket', 'Hasil pemeriksaan', 'area']], '/api/staf/catat'], u: [null, null, '/api/staf/sertifikat/usul'] };
    $$('[data-a]', d).forEach(b => b.onclick = coba(async () => { const [j, r, url, t] = A[b.dataset.a]; const v = r ? await tanya(j, r, { teks: t || '' }) : {}; if (!v) return; if (v.menit) v.menit = +v.menit; await post(url, { id: p.id, ...v, ...(b.dataset.a === 'cs' ? { selesai: true } : {}) }); kabar('Tersimpan.'); d.tutup(); await segar(); }));
  };
  let segar = async () => { data = await get('/api/staf/pantau?id=' + encodeURIComponent(id)); if (document.contains(w) && !document.querySelector('dialog[open]')) { gambar(); hidupkan(w); } };
  let ruang = null, ruangAkhir = 0;
  const detakRuang = async () => {
    if (!ruang) return; let sisa = ruangAkhir - Date.now();
    if (sisa <= 0) { try { ruang = await get('/api/staf/ruang?id=' + encodeURIComponent(id)); ruangAkhir = Date.now() + ruang.sisa; sisa = ruang.sisa; } catch { return; } }
    for (const [k, s] of [['#rk', '#rs'], ['#rkb', '#rsb']]) { if ($(k)) $(k).textContent = ruang.kode; if ($(s)) $(s).style.setProperty('--sisa', sisa / ruang.jendela); }
  };
  const segar0 = segar; segar = async () => { await segar0(); if (data.ruang && !ruang) { ruang = data.ruang; ruangAkhir = Date.now() + ruang.sisa; } detakRuang(); };
  await segar(); tarik = setInterval(() => segar().catch(() => {}), 8000); const tRuang = setInterval(() => { if (!document.contains(w)) return clearInterval(tRuang); detakRuang(); }, 1000);
  const lama = S.bersih; S.bersih = () => { clearInterval(tarik); lama?.(); };
}

const durasi = ms => { const m = Math.max(0, Math.round(ms / 6e4)); return m < 60 ? m + ' menit' : m < 1440 ? Math.floor(m / 60) + ' jam ' + (m % 60) + ' menit' : Math.round(m / 1440) + ' hari'; };
const JK = { buka: ['putar', 'masuk atau membuka ujian'], keluar: ['awas', 'meninggalkan halaman'], kembali: ['panah', 'kembali ke halaman'], 'catatan-berat': ['bendera', 'catatan pengawas'], luring: ['info', 'jaringan terputus'] };
function sisiPantau(data, a) {
  const b = k => a.filter(p => !p.selesai && p.blok === k).length, n = Math.max(1, a.length);
  const pos = [['L', 'Listening', b('L')], ['S', 'Structure', b('S')], ['R', 'Reading', b('R')], ['', 'Selesai', a.filter(p => p.selesai).length]];
  return `<aside class="pantau-sisi"><section class="kartu"><div class="kartu-kepala"><h2 class="h3">${ik('analitik')}Posisi peserta</h2></div>
    <div class="posisi">${pos.map(([k, t, v]) => `<div><span>${k ? `<span class="bag-lencana ${k}">${k}</span>` : ik('centang')}${t}</span><b>${v}</b><i style="--p:${v / n}"></i></div>`).join('')}</div></section>
    <section class="kartu"><div class="kartu-kepala"><h2 class="h3">${ik('riwayat')}Kejadian terbaru</h2></div>
    ${data.kejadian.length ? `<ul class="kejadian">${data.kejadian.slice(0, 14).map(x => `<li class="${x.jenis}">${ik(JK[x.jenis][0])}<span class="min"><b>${e(x.nama)}</b><small>${JK[x.jenis][1]}${x.jenis === 'catatan-berat' ? ': ' + e(x.ket) : ''}</small></span><small class="m">${jamP(x.jam)}</small></li>`).join('')}</ul>` : '<p class="m kecil">Belum ada kejadian.</p>'}</section></aside>`;
}

// ================= PESERTA
async function hPeserta(w) {
  let q = '', lihat = false;
  const gambar = () => {
    const a = D.peserta.filter(p => !q || (p.nim + p.nama + p.prodi).toLowerCase().includes(q)), prodi = new Set(D.peserta.map(p => p.prodi));
    $('#tp').innerHTML = `<table class="tabel"><thead><tr><th>Peserta</th><th>NIM</th><th>Prodi</th><th>Kode akses ${`<button class="btn hantu ikon kecil" id="lk" title="Tampilkan">${ik('lihat')}</button>`}</th></tr></thead><tbody>${a.slice(0, 300).map(p => `<tr><td><span class="baris">${avatar(p.nama, 'kecil')}<b>${e(p.nama)}</b></span></td><td><code>${e(p.nim)}</code></td><td>${e(p.prodi)}</td><td><code>${lihat ? e(p.kode) : '••••••••'}</code></td></tr>`).join('')}</tbody></table>${a.length > 300 ? `<p class="m">Menampilkan 300 dari ${a.length}.</p>` : ''}`;
    $('#pn').textContent = `${a.length} peserta · ${prodi.size} prodi`;
    $('#lk').onclick = () => { lihat = !lihat; gambar(); };
  };
  w.innerHTML = `<div class="kepala-hal naik"><div><p class="eyebrow">${ik('peserta')}Peserta</p><h1 class="h1">Daftar mahasiswa</h1><p class="m" id="pn"></p></div><div class="baris"><button class="btn kedua" id="ck">${ik('cetak')}Cetak kartu kode</button>${D.google ? `<button class="btn kedua" id="impG">${ik('ombak')}Ambil dari Sheets</button>` : ''}<button class="btn utama" id="imp">${ik('unggah')}Impor peserta</button></div></div>
  <section class="kartu naik" style="--i:1"><div class="alat"><label class="cari">${ik('cari')}<input class="in" id="pq" placeholder="Cari nama, NIM, atau prodi"></label></div><div class="t" id="tp"></div></section>`;
  gambar(); $('#pq').oninput = ev => { q = ev.target.value.toLowerCase(); gambar(); };
  $('#ck').onclick = () => { const x = window.open('', '_blank'); if (!x) return kabar('Izinkan jendela baru untuk mencetak.', 'x'); x.document.write(`<title>Kartu kode Ki-Tirta</title><style>body{font:13px system-ui;display:grid;grid-template-columns:repeat(3,1fr);gap:8px}div{border:1px dashed #999;padding:10px}code{font:600 16px monospace}</style>${D.peserta.map(p => `<div><b>${e(p.nama)}</b><br>NIM ${e(p.nim)}<br>Kode: <code>${e(p.kode)}</code></div>`).join('')}`); x.document.close(); x.print(); };
  if ($('#impG')) $('#impG').onclick = coba(async () => { const b = $('#impG'); b.disabled = true; try { const r = await post('/api/staf/peserta/sheets'); kabar(`${r.n} peserta dari tab "Impor Peserta" (${r.baru} baru, kode dibuat otomatis).`); muat(); } finally { b.disabled = false; } });
  $('#imp').onclick = () => {
    const d = laci({ judul: 'Impor peserta', sub: 'Tempel dari Excel atau Google Sheets: NIM, Nama, Prodi. NIM yang sudah ada diperbarui; kode aksesnya tetap.', lebar: 720, isi: `<label class="ruas"><span>Daftar</span><textarea class="in tinggi" id="csv" placeholder="NIM, Nama, Prodi"></textarea></label><div id="pr"></div>`, kaki: `<span class="m" id="prn"></span><button class="btn kedua" data-tutup>Batal</button><button class="btn utama" id="ok" disabled>${ik('unggah')}Impor</button>` });
    $('#csv', d).oninput = () => { const b = $('#csv', d).value.split(/\r?\n/).map(x => x.split(/[;,\t]/).map(y => y.trim())).filter(x => x[0] && x[0].toLowerCase() !== 'nim'), sah = x => /^[\w.-]{3,20}$/.test(x[0]) && x[1], ada = new Set(D.peserta.map(p => p.nim)), salah = b.filter(x => !sah(x)).length;
      $('#pr', d).innerHTML = b.length ? `<table class="tabel kecil"><thead><tr><th></th><th>NIM</th><th>Nama</th><th>Prodi</th></tr></thead><tbody>${b.slice(0, 60).map(x => `<tr class="${sah(x) ? '' : 'baris-salah'}"><td>${sah(x) ? (ada.has(x[0]) ? cip('perbarui', 'emas') : cip('baru', 'ok')) : cip('salah', 'bata')}</td><td>${e(x[0])}</td><td>${e(x[1] || '')}</td><td>${e(x[2] || '')}</td></tr>`).join('')}</tbody></table>` : '';
      $('#prn', d).textContent = b.length ? `${b.length} baris${salah ? `, ${salah} salah format` : ''}` : ''; $('#ok', d).disabled = !b.length || salah > 0; };
    $('#ok', d).onclick = coba(async () => { const r = await post('/api/staf/peserta', { csv: $('#csv', d).value }); d.tutup(); kabar(`${r.n} peserta diimpor (${r.baru} baru).`); muat(); });
  };
}

// ================= SKEMA
function tangga(lv, persen) {
  const lo = persen ? 0 : 310, hi = persen ? 100 : 677;
  return `<div class="tangga-skala">${lv.map((l, j) => { const a = (Math.max(lo, l.min) - lo) / (hi - lo), b = ((lv[j + 1]?.min ?? hi) - lo) / (hi - lo); return `<div style="left:${a * 100}%;width:${(b - a) * 100}%;--j:${j}" title="${e(l.nama)} ≥ ${l.min}"><span>${e(String(l.nama).split('·').pop().trim())}</span><small>${l.min}</small></div>`; }).join('')}</div>`;
}
async function hSkema(w) {
  const saya = D.saya.id;
  w.innerHTML = `<div class="kepala-hal naik"><div><p class="eyebrow">${ik('skema')}Skema penilaian</p><h1 class="h1">Cara skor dihitung</h1><p class="m">Skema dibekukan ke setiap ujian saat dimulai. Sesi sertifikat hanya boleh memakai skema yang sudah disahkan orang kedua.</p></div>${bisa('skema.usul') ? `<button class="btn utama" id="us">${ik('tambah')}Usulkan skema</button>` : ''}</div>
  <div class="kisi-skema">${D.skema.map((k, j) => `<article class="kartu skema-kartu naik" style="--i:${j}"><div class="baris antara">${cip(k.status === 'disahkan' ? 'Disahkan' : 'Usulan', k.status === 'disahkan' ? 'ok' : 'emas')}<small class="m">${{ persen: 'Persen berbobot', linear: 'Struktur ITP, estimasi linear', tabel: 'Struktur ITP, tabel konversi' }[k.isi.jenis]}</small></div>
    <h3 class="h2">${e(k.nama)}</h3>${tangga(k.isi.level, k.isi.jenis === 'persen')}
    ${k.isi.bobot ? `<p class="m">Bobot L ${k.isi.bobot.L} · S ${k.isi.bobot.S} · R ${k.isi.bobot.R}</p>` : ''}<p class="m kecil">${e(k.isi.sumber)}</p>
    <div class="baris antara"><small class="m">Diusulkan ${e(k.pengusulNama)}${k.pengesahNama ? ' · disahkan ' + e(k.pengesahNama) : ''}</small>${k.status === 'usul' && bisa('skema.sah') ? (k.pengusul === saya ? '<small class="m">Menunggu rekan</small>' : `<button class="btn utama kecil" data-k="${k.id}">${ik('centang')}Sahkan</button>`) : ''}</div></article>`).join('')}</div>
  <p class="m kecil naik">Skor “linear” adalah estimasi pada rentang ITP, bukan tabel konversi ETS. Untuk syarat lulus, tetapkan batas lewat panel penetapan standar sesudah uji coba, lalu tuangkan dalam SK.</p>`;
  $$('[data-k]').forEach(b => b.onclick = coba(async () => { await post('/api/staf/skema/sah', { id: b.dataset.k }); kabar('Skema disahkan.'); muat(); }));
  if ($('#us')) $('#us').onclick = () => {
    const d = laci({ judul: 'Usulkan skema', sub: 'Rekan super admin yang lain akan mengesahkan.', lebar: 680, isi: `<form id="fk" class="tumpuk"><div class="kisi2"><label class="ruas"><span>Nama</span><input class="in" name="nama" required></label><label class="ruas"><span>Jenis</span><select class="in" name="jenis" id="kj"><option value="persen">Persen berbobot</option><option value="linear">Struktur ITP, estimasi linear</option><option value="tabel">Struktur ITP, tabel konversi sendiri</option></select></label></div>
      <div class="kisi3 kp"><label class="ruas"><span>Bobot Listening</span><input class="in" name="L" type="number" value="1" min="0" step="any"></label><label class="ruas"><span>Bobot Structure</span><input class="in" name="S" type="number" value="1" min="0" step="any"></label><label class="ruas"><span>Bobot Reading</span><input class="in" name="R" type="number" value="1" min="0" step="any"></label></div>
      <div class="kt tumpuk" hidden>${[['L', 51], ['S', 41], ['R', 51]].map(([b, n]) => `<label class="ruas"><span>${NB[b]}: ${n} angka, mulai dari 0 benar</span><textarea class="in" name="t${b}"></textarea></label>`).join('')}</div>
      <label class="ruas"><span>Dasar atau sumber</span><input class="in" name="sumber" required placeholder="mis. Hasil panel Angoff Unit Bahasa, 12 Jan 2027"></label>
      <label class="ruas"><span>Jenjang, satu per baris: nama; batas</span><textarea class="in" name="level" id="kl" required>Tirta 1 · Mata Air; 0\nTirta 2 · Anak Sungai; 40\nTirta 3 · Sungai; 55\nTirta 4 · Muara; 70\nTirta 5 · Samudra; 85</textarea></label><div id="kv"></div></form>`, kaki: `<button class="btn kedua" data-tutup>Batal</button><button class="btn utama" id="ok">${ik('centang')}Usulkan</button>` });
    const lv = () => $('#kl', d).value.split('\n').filter(x => x.trim()).map(x => { const [a, b] = x.split(';'); return { nama: a.trim(), min: parseFloat(b) }; });
    const ub = () => { const j = $('#kj', d).value; $('.kp', d).hidden = j !== 'persen'; $('.kt', d).hidden = j !== 'tabel'; try { $('#kv', d).innerHTML = `<p class="eyebrow">Pratinjau</p>${tangga(lv().filter(l => Number.isFinite(l.min)), j === 'persen')}`; } catch {} };
    $('#kj', d).onchange = ub; $('#kl', d).oninput = ub; ub();
    $('#ok', d).onclick = coba(async () => { const f = $('#fk', d); if (!f.reportValidity()) return; const v = isian(f), isi = { jenis: v.jenis, sumber: v.sumber, level: lv() }; if (v.jenis === 'persen') isi.bobot = { L: +v.L, S: +v.S, R: +v.R }; if (v.jenis === 'tabel') isi.tabel = Object.fromEntries(['L', 'S', 'R'].map(b => [b, v['t' + b].split(/[\s,;]+/).filter(Boolean).map(Number)])); await post('/api/staf/skema', { nama: v.nama, isi }); d.tutup(); kabar('Skema diusulkan.'); muat(); });
  };
}

// ================= SERTIFIKAT: alur usul -> pengesahan -> terbit
async function hSertifikat(w) {
  const r = await get('/api/staf/sertifikat'), saya = D.saya.id, t = r.ttd;
  const siap = r.calon.filter(c => !c.halangan.length), tahan = r.calon.filter(c => c.halangan.length);
  const usul = r.daftar.filter(c => c.status === 'usul'), terbit = r.daftar.filter(c => c.status === 'terbit'), lain = r.daftar.filter(c => ['tolak', 'cabut'].includes(c.status));
  const bisaTerbit = usul.filter(c => c.pengusul !== saya && bisa('sertifikat.terbit'));
  const kartu = (c, aksi) => `<li class="sk-kartu"><div class="baris antara"><b>${e(c.isi?.nama || c.nama)}</b><span class="angka">${c.isi ? c.isi.total : c.hasil?.total ?? '–'}</span></div><small class="m">${e(c.isi ? c.nomor : c.nim)} · ${e(c.isi?.level || c.hasil?.level || '')}</small>${aksi || ''}</li>`;
  w.innerHTML = `<div class="kepala-hal naik"><div><p class="eyebrow">${ik('sertifikat')}Sertifikat</p><h1 class="h1">Dari hasil ujian ke sertifikat resmi</h1><p class="m">Diusulkan satu super admin, diterbitkan super admin lain dengan nomor berita acara yang ditandatangani Ketua Unit Bahasa dan Direktur.</p></div>
    <a class="ttd-ringkas kartu" href="#/a/akun">${ik('tanda')}<span><small>Penanda tangan</small><b>${e(t.ketua.nama)}</b><b>${e(t.direktur.nama)}</b></span></a></div>
  <div class="kanban naik" style="--i:1">
    <section class="kolom-k"><header><span class="k-no">1</span><b>Siap diusulkan</b><span class="m">${siap.length}</span></header>${siap.length && bisa('sertifikat.usul') ? `<button class="btn utama penuh kecil" id="usulSemua">${ik('panah')}Usulkan semua (${siap.length})</button>` : ''}
      <ul>${siap.map(c => kartu(c, `<button class="btn kedua kecil" data-usul="${c.id}">Usulkan</button>`)).join('') || '<li class="m kecil">Belum ada hasil yang memenuhi syarat.</li>'}</ul>
      ${tahan.length ? `<details class="tahan"><summary>${tahan.length} tertahan</summary><ul>${tahan.map(c => `<li class="sk-kartu redup"><b>${e(c.nama)}</b><small class="m">${e(c.halangan.join(' '))}</small></li>`).join('')}</ul></details>` : ''}</section>
    <section class="kolom-k"><header><span class="k-no">2</span><b>Menunggu pengesahan</b><span class="m">${usul.length}</span></header>${bisaTerbit.length ? `<button class="btn utama penuh kecil" id="terbitSemua">${ik('sertifikat')}Terbitkan ${bisaTerbit.length} dengan satu berita acara</button>` : ''}
      <ul>${usul.map(c => kartu(c, c.pengusul === saya ? `<small class="m">Usulan Anda · menunggu rekan</small>` : bisa('sertifikat.terbit') ? `<div class="baris"><button class="btn utama kecil" data-terbit="${c.nomor}">Terbitkan</button><button class="btn hantu kecil bata" data-tolak="${c.nomor}">Tolak</button></div>` : '')).join('') || '<li class="m kecil">Kosong.</li>'}</ul></section>
    <section class="kolom-k"><header><span class="k-no ok">3</span><b>Terbit</b><span class="m">${terbit.length}</span></header>
      <ul>${terbit.map(c => kartu(c, `<div class="baris"><a class="btn kedua kecil" href="#/cek/${e(c.nomor)}">${ik('lihat')}Lihat</a>${bisa('sertifikat.terbit') && c.pengusul !== saya ? `<button class="btn hantu kecil bata" data-cabut="${c.nomor}">Cabut</button>` : ''}</div>`)).join('') || '<li class="m kecil">Belum ada.</li>'}</ul></section>
    <section class="kolom-k redup"><header><span class="k-no">×</span><b>Ditolak / dicabut</b><span class="m">${lain.length}</span></header><ul>${lain.map(c => kartu(c, cip(c.status, 'bata'))).join('') || '<li class="m kecil">Tidak ada.</li>'}</ul></section>
  </div>
  <div class="sert-bawah naik" style="--i:2">
    <section class="kartu"><div class="kartu-kepala"><h2 class="h3">${ik('audit')}Syarat sebuah hasil layak disertifikasi</h2></div>
      <ul class="syarat">${[['sesi', 'Sesi bertujuan sertifikat', 'Sesi latihan dan penempatan tidak menghasilkan sertifikat.'], ['bank', 'Formulir penuh 50/40/50', 'Seluruh soal berasal dari kolam ujian yang sudah ditelaah.'], ['skema', 'Skema nilai disahkan', 'Diusulkan satu super admin, disahkan super admin lain.'], ['lihat', 'Sesi berpengawas', 'Ada pengawas yang tercatat selama sesi.'], ['bendera', 'Tanpa catatan kejadian terbuka', 'Catatan berat harus diselesaikan dulu.']].map(([i, t, k]) => `<li>${ik(i)}<span><b>${t}</b><small class="m">${k}</small></span></li>`).join('')}</ul></section>
    <section class="kartu"><div class="kartu-kepala"><h2 class="h3">${ik('tanda')}Alur pengesahan</h2></div>
      <ol class="alur-sah">${['Super admin A mengusulkan hasil yang memenuhi syarat.', 'Ketua Unit Bahasa dan Direktur menandatangani berita acara atau SK di atas kertas.', 'Super admin B memasukkan nomor berita acara, lalu menerbitkan.', 'Nama penanda tangan dibekukan ke dalam sertifikat dan disegel hash.', 'Siapa pun dapat memeriksa keaslian lewat QR atau nomor sertifikat.'].map((x, i) => `<li style="--i:${i}"><span>${i + 1}</span>${x}</li>`).join('')}</ol></section>
  </div>`;
  const dasar = async n => (await tanya('Terbitkan sertifikat', [['dasar', 'Nomor berita acara atau SK pengesahan']], { teks: `${n} sertifikat akan memuat nama ${e(t.ketua.nama)} dan ${e(t.direktur.nama)}. Pastikan berita acara sudah ditandatangani keduanya.`, tombol: 'Terbitkan' }))?.dasar;
  $$('[data-usul]').forEach(b => b.onclick = coba(async () => { await post('/api/staf/sertifikat/usul', { id: b.dataset.usul }); kabar('Diusulkan.'); muat(); }));
  if ($('#usulSemua')) $('#usulSemua').onclick = coba(async () => { for (const c of siap) await post('/api/staf/sertifikat/usul', { id: c.id }); kabar(siap.length + ' sertifikat diusulkan.'); muat(); });
  $$('[data-terbit]').forEach(b => b.onclick = coba(async () => { const x = await dasar(1); if (!x) return; await post('/api/staf/sertifikat/putus', { nomor: b.dataset.terbit, putusan: 'terbit', dasar: x }); kabar('Sertifikat terbit.'); muat(); }));
  if ($('#terbitSemua')) $('#terbitSemua').onclick = coba(async () => { const x = await dasar(bisaTerbit.length); if (!x) return; for (const c of bisaTerbit) await post('/api/staf/sertifikat/putus', { nomor: c.nomor, putusan: 'terbit', dasar: x }); kabar(bisaTerbit.length + ' sertifikat terbit.'); muat(); });
  for (const [a, j] of [['tolak', 'Tolak usulan'], ['cabut', 'Cabut sertifikat']]) $$(`[data-${a}]`).forEach(b => b.onclick = coba(async () => { const v = await tanya(j, [['alasan', 'Alasan']], { tombol: j, bahaya: true }); if (!v) return; await post('/api/staf/sertifikat/putus', { nomor: b.dataset[a], putusan: a, alasan: v.alasan }); kabar('Tersimpan.'); muat(); }));
}

// ================= ANALITIK
async function hAnalitik(w) {
  const a = await get('/api/staf/analitik'), lv = Object.entries(a.level), mx = Math.max(1, ...lv.map(x => x[1]));
  w.innerHTML = `<div class="kepala-hal naik"><div><p class="eyebrow">${ik('analitik')}Analitik</p><h1 class="h1">Data untuk model pembelajaran</h1><p class="m">${a.n} hasil ujian. Kelompok di bawah 10 peserta disembunyikan agar tidak menunjuk orang. Perbandingan belum berarti sebab-akibat.</p></div></div>
  <div class="dasbor">
    <section class="kartu k5 naik" style="--i:1"><div class="kartu-kepala"><h2 class="h3">${ik('ombak')}Sebaran jenjang</h2></div>${lv.length ? `<div class="batang">${lv.map(([k, n], j) => `<div style="--p:${n / mx};--i:${j}"><i></i><b>${n}</b><small>${e(String(k).split('·').pop().trim())}</small></div>`).join('')}</div>` : kosong('analitik', 'Data belum cukup', 'Tampil sesudah sedikitnya 10 hasil.')}</section>
    <section class="kartu k7 naik" style="--i:2"><div class="kartu-kepala"><h2 class="h3">${ik('komputer')}Perangkat</h2></div><table class="tabel"><thead><tr><th>Perangkat</th><th>Peserta</th><th>Rata-rata benar</th></tr></thead><tbody>${a.alat.map(x => `<tr><td><span class="baris">${ik(x.k)}${e(x.k)}</span></td><td>${x.n}</td><td>${x.rata == null ? '<span class="m">data belum cukup</span>' : `<span class="bar-mini lebar"><i style="--p:${x.rata}"></i></span> ${Math.round(x.rata * 100)}%`}</td></tr>`).join('') || '<tr><td colspan="3" class="m">Belum ada.</td></tr>'}</tbody></table></section>
    <section class="kartu k12 naik" style="--i:3"><div class="kartu-kepala"><h2 class="h3">${ik('peserta')}Kemampuan per prodi</h2></div>${Object.entries(a.prodi).map(([p, t]) => `<h3 class="sub-judul">${e(p)}</h3>${Object.keys(t).length ? `<div class="kisi-terampil">${Object.entries(t).sort((x, y) => x[1][0] / x[1][1] - y[1][0] / y[1][1]).map(([k, [b, n]]) => `<div><span>${e(k)}</span><span class="bar-mini lebar"><i style="--p:${b / n}"></i></span><b>${Math.round(100 * b / n)}%</b></div>`).join('')}</div>` : '<p class="m kecil">Data belum cukup.</p>'}`).join('') || kosong('peserta', 'Belum ada data prodi', '')}</section>
    <section class="kartu k12 naik" style="--i:4"><div class="kartu-kepala"><h2 class="h3">${ik('telaah')}Mutu soal</h2><small class="m">r negatif atau mendekati nol menandai soal untuk ditelaah ulang. Di bawah 30 peserta, angkanya belum dapat dipakai.</small></div>
      <div class="t"><table class="tabel"><thead><tr><th>Soal</th><th>Keterampilan</th><th>n</th><th>p (mudah)</th><th>r (beda)</th><th></th></tr></thead><tbody>${a.butir.map(b => `<tr><td>${e(b.teks.slice(0, 80))}</td><td>${e(b.terampil)}</td><td>${b.n}</td><td>${b.p.toFixed(2)}</td><td>${b.r == null ? '–' : b.r.toFixed(2)}</td><td>${b.n < 30 ? cip('n kurang') : b.r != null && b.r < .15 ? cip('telaah', 'bata') : cip('baik', 'ok')}</td></tr>`).join('') || '<tr><td colspan="6" class="m">Belum ada.</td></tr>'}</tbody></table></div></section>
  </div>`;
}

// ================= AUDIT
async function hAudit(w) {
  const a = await get('/api/staf/audit');
  w.innerHTML = `<div class="kepala-hal naik"><div><p class="eyebrow">${ik('audit')}Rantai audit</p><h1 class="h1">Setiap keputusan tercatat</h1><p class="m">Tiap catatan mengunci catatan sebelumnya dengan sidik SHA-256. Mengubah satu baris memutus rantai.</p></div></div>
  <div class="sorotan besar ${a.utuh ? '' : 'bata'} naik" style="--i:1">${ik(a.utuh ? 'audit' : 'awas')}<div><b>${a.utuh ? 'Rantai utuh' : 'Rantai rusak'}</b><p class="m">${a.n} catatan diperiksa ulang barusan.</p></div></div>
  <section class="kartu naik" style="--i:2"><ul class="garis-audit">${a.akhir.map(x => { let d = {}; try { d = JSON.parse(x.data); } catch {} return `<li>${avatar(x.aktorNama, 'kecil')}<div class="min"><b>${e(x.aktorNama)}</b> <span>${e((AKSI[x.aksi] || x.aksi).toLowerCase())}</span>${d.id || d.nomor ? ` <code>${e(d.nomor || d.id)}</code>` : ''}${d.catatan || d.alasan || d.ket ? `<small class="m">“${e(d.catatan || d.alasan || d.ket)}”</small>` : ''}</div><small class="m">${tgl(x.jam)}</small><code class="sidik" title="${e(x.cap)}">${e(x.cap.slice(0, 8))}</code></li>`; }).join('')}</ul></section>`;
}

// ================= AKUN & PEMBAGIAN KERJA
// ================= GOOGLE & SUARA
const SUARA_GOOGLE = { pria: ['en-US-Neural2-D', 'en-US-Neural2-J', 'en-US-Neural2-I', 'en-US-Neural2-A'], wanita: ['en-US-Neural2-F', 'en-US-Neural2-C', 'en-US-Neural2-E', 'en-US-Neural2-G', 'en-US-Neural2-H'] };
const CONTOH_DENGAR = { naskah: 'Man: Excuse me, are the engineering books on this floor?\nWoman: No, they are on the second floor, next to the reading room.', soal: ['Where are the engineering books?'] };
async function hIntegrasi(w) {
  const x = await get('/api/staf/integrasi'), s = x.suara || {}, sin = x.sinkron;
  let mesin = x.mesin;
  const status = (ok, t, ket) => `<div class="status-int ${ok ? 'ok' : ''}"><span class="titik-st"></span><div><b>${t}</b><small class="m">${ket}</small></div></div>`;
  const daftar = m => m === 'piper' ? x.piper : m === 'google' ? SUARA_GOOGLE : { pria: ['Microsoft David'], wanita: ['Microsoft Zira'] };
  const nama = (m, id) => m === 'piper' ? namaSuara(id) : id;
  const opsi = (m, ids, v) => [...new Set([v, ...ids])].filter(x => x && ids.includes(x)).map(n => `<option value="${e(n)}" ${n === v ? 'selected' : ''}>${e(nama(m, n))}</option>`).join('');
  const isiSuara = m => {
    const L = daftar(m), sama = m === s.mesin, ambil = (k, d) => sama && s[k] ? s[k] : d;
    if (m === 'windows') return '<p class="m">Suara Windows (David dan Zira) hanya ada saat server berjalan di komputer Windows ini.</p>';
    return `<div class="kisi2"><label class="ruas"><span>Pria (Man)</span><select class="in" name="pria">${opsi(m, L.pria, ambil('pria', L.pria[0]))}</select></label>
      <label class="ruas"><span>Wanita (Woman)</span><select class="in" name="wanita">${opsi(m, L.wanita, ambil('wanita', L.wanita[0]))}</select></label>
      <label class="ruas"><span>Narator (pertanyaan)</span><select class="in" name="narator">${opsi(m, L.pria.concat(L.wanita), ambil('narator', m === 'piper' ? 'en_US-norman-medium' : L.pria[1]))}</select></label>
      <label class="ruas"><span>Laju bicara <b id="lj">${s.laju || 0.92}</b></span><input type="range" name="laju" min="0.7" max="1.1" step="0.02" value="${s.laju || 0.92}"></label></div>
      ${m === 'piper' ? '<p class="m kecil">Semua suara Piper ini berlisensi domain publik atau CC0. Model diunduh sekali per peramban (±63 MB per suara) dari Hugging Face, lalu tersimpan.</p>' : '<p class="m kecil">Google Text-to-Speech memerlukan tagihan Google Cloud aktif.</p>'}`;
  };
  w.innerHTML = `<div class="kepala-hal naik"><div><p class="eyebrow">${ik('ombak')}Google & suara</p><h1 class="h1">Integrasi layanan</h1><p class="m">Ujian berjalan di server dan basis data ${e(x.basis)}. Google Sheets menerima salinan untuk manajemen. Audio Listening dibuat dari naskah dengan mesin suara pilihan di bawah.</p></div>
    ${x.google ? `<div class="baris"><button class="btn kedua" id="uji">${ik('audit')}Uji koneksi</button>${x.sheet ? `<button class="btn utama" id="sin">${ik('putar')}Sinkronkan sekarang</button>` : ''}</div>` : ''}</div>
  <div class="int-tata">
    <section class="kartu naik" style="--i:1"><div class="kartu-kepala"><h2 class="h3">${ik('audit')}Keadaan</h2></div>
      <div class="status-daftar">
        ${status(true, 'Basis data: ' + e(x.basis), x.basis === 'Turso' ? 'Data ujian tersimpan di Turso (libSQL).' : 'Berkas SQLite di komputer ini.')}
        ${status(true, 'Mesin suara: ' + namaMesin(x.mesin), x.mesin === 'piper' ? 'Gratis, tanpa Google. Suara dibuat di peramban staf lalu diunggah.' : x.mesin === 'google' ? 'Suara neural, perlu tagihan Google Cloud aktif.' : 'Hanya saat server berjalan di Windows.')}
        ${status(x.google, 'Akun layanan Google', x.google ? e(x.email) : x.galat ? e(x.galat) : 'Belum diatur.')}
        ${status(!!x.sheet, 'Google Sheets', x.sheet ? `<a class="tautan" href="${e(x.sheet)}" target="_blank" rel="noopener">Buka spreadsheet</a> · ${sin ? (sin.ok ? 'sinkron ' + lalu(sin.jam) : `<span class="bata">gagal: ${e(sin.galat)}</span>`) : 'belum pernah sinkron'}` : 'Isi GOOGLE_SHEET_ID.')}
        ${status(!!x.folder, 'Google Drive (arsip audio, opsional)', x.folder ? `<a class="tautan" href="${e(x.folder)}" target="_blank" rel="noopener">Buka folder</a> · harus berada di Shared Drive` : 'Tidak dipakai. Audio tetap tersimpan di basis data.')}
      </div><div id="hu"></div></section>
    <section class="kartu naik" style="--i:2"><div class="kartu-kepala"><h2 class="h3">${ik('dengar')}Suara Listening</h2></div>
      <form id="fs" class="tumpuk">
        ${x.tersedia.length > 1 ? `<div class="ruas"><span>Mesin</span><span class="segmen kecil penuh" id="pm">${x.tersedia.map(m => `<button type="button" data-m="${m}" class="${m === mesin ? 'aktif' : ''}">${m === 'piper' ? 'Piper (gratis)' : m === 'google' ? 'Google TTS' : 'Windows'}</button>`).join('')}</span></div>` : ''}
        <div id="ps">${isiSuara(mesin)}</div>
        <div class="baris"><button type="button" class="btn kedua" id="dg">${ik('putar')}Dengarkan</button><button type="button" class="btn kedua" id="sp" ${mesin === 'piper' ? '' : 'hidden'}>${ik('unduh')}Siapkan di peramban ini</button><button class="btn utama">${ik('centang')}Simpan suara</button></div>
        <p class="m kecil" id="pk">Berlaku untuk audio yang dibuat sesudah disimpan. Audio yang sudah ditelaah tidak berubah.</p></form>
      <div class="sorotan">${ik('info')}<span>Penulis cukup menulis <code>Man: ...</code> dan <code>Woman: ...</code> per baris. Audio dibuat saat draf disimpan, lalu masuk telaah bersama soalnya.</span></div></section>
  </div>`;
  if ($('#uji')) $('#uji').onclick = coba(async () => { const b = $('#uji'); b.disabled = true; try { const r = await post('/api/staf/integrasi/uji'); $('#hu').innerHTML = `<ul class="uji-hasil">${Object.entries({ suara: 'Suara', sheet: 'Sheets', drive: 'Drive' }).map(([k, t]) => `<li class="${r[k].ok ? 'ok' : 'x'}">${ik(r[k].ok ? 'centang' : 'awas')}<b>${t}</b><small>${e(r[k].ket)}</small></li>`).join('')}</ul>`; } finally { b.disabled = false; } });
  if ($('#sin')) $('#sin').onclick = coba(async () => { const b = $('#sin'); b.disabled = true; b.innerHTML = '<span class="pemuat kecil"></span>Menyalin…'; try { const r = await post('/api/staf/integrasi/sinkron'); kabar(`${r.tab} tab diperbarui di Google Sheets.`); hIntegrasi(w); } finally { b.disabled = false; } });
  const f = $('#fs'), ikat = () => { if (f.laju) f.laju.oninput = () => { $('#lj').textContent = f.laju.value; }; };
  ikat();
  $$('[data-m]', f).forEach(b => b.onclick = () => { mesin = b.dataset.m; $$('[data-m]', f).forEach(y => y.classList.toggle('aktif', y === b)); $('#ps').innerHTML = isiSuara(mesin); ikat(); if ($('#sp')) $('#sp').hidden = mesin !== 'piper'; });
  const simpanSuara = async () => { const d = isian(f); await post('/api/staf/integrasi/suara', { mesin, pria: d.pria, wanita: d.wanita, narator: d.narator, laju: +(d.laju || 0.92) }); D.mesin = mesin; };
  f.onsubmit = coba(async ev => { ev.preventDefault(); await simpanSuara(); kabar('Pilihan suara tersimpan.'); });
  $('#dg').onclick = coba(async () => { const b = $('#dg'), tulis = t => { b.innerHTML = `<span class="pemuat kecil"></span>${t}`; }; b.disabled = true; tulis('Menyusun…'); try { await simpanSuara(); new Audio(URL.createObjectURL(await contohSuara(CONTOH_DENGAR.naskah, CONTOH_DENGAR.soal, m => tulis(teksSuara(m))))).play(); } finally { b.disabled = false; b.innerHTML = ik('putar') + 'Dengarkan'; } });
  if ($('#sp')) $('#sp').onclick = coba(async () => { const b = $('#sp'), d = isian(f), tulis = t => { b.innerHTML = `<span class="pemuat kecil"></span>${t}`; }; b.disabled = true; tulis('Menyiapkan…'); try { await piper({ jenis: 'siapkan', ids: [...new Set([d.pria, d.wanita, d.narator])] }, m => tulis(teksSuara(m))); kabar('Suara siap di peramban ini. Pembuatan audio berikutnya tidak perlu mengunduh lagi.'); } finally { b.disabled = false; b.innerHTML = ik('unduh') + 'Siapkan di peramban ini'; } });
}

async function hAkun(w) {
  const sup = bisa('akun'), K = D.kuasaNama, t = D.ttd;
  w.innerHTML = `<div class="kepala-hal naik"><div><p class="eyebrow">${ik('akun')}Akun & pembagian kerja</p><h1 class="h1">Siapa boleh apa</h1><p class="m">Dua peran saja. Super admin boleh semua; admin mengerjakan operasional. Keputusan mutu selalu diputus orang kedua, sehingga dibutuhkan dua super admin aktif.</p></div>${sup ? `<button class="btn utama" id="ba">${ik('tambah')}Tambah akun</button>` : ''}</div>
  <div class="dasbor">
    <section class="kartu k7 naik" style="--i:1"><div class="kartu-kepala"><h2 class="h3">${ik('peserta')}Akun pengelola</h2></div>
      <ul class="akun-daftar">${D.akun.map(a => `<li class="${a.aktif === 0 ? 'redup' : ''}">${avatar(a.nama, a.peran)}<span class="min"><b>${e(a.nama)}${a.id === D.saya.id ? ' <small class="m">(Anda)</small>' : ''}</b><small class="m">${e(a.id)}${a.jabatan ? ' · ' + e(a.jabatan) : ''}</small></span><span class="peran-cip ${a.peran}">${a.peran === 'super' ? 'Super admin' : 'Admin'}</span>
        ${sup && a.id !== D.saya.id ? `<span class="baris"><button class="btn hantu kecil" data-kode="${a.id}" title="Buat kode baru">${ik('kunci')}</button><button class="btn hantu kecil" data-peran="${a.id}" data-ke="${a.peran === 'super' ? 'admin' : 'super'}">${a.peran === 'super' ? 'Jadikan admin' : 'Jadikan super'}</button><button class="btn hantu kecil ${a.aktif ? 'bata' : ''}" data-aktif="${a.id}" data-ke="${a.aktif ? 0 : 1}">${a.aktif ? 'Nonaktifkan' : 'Aktifkan'}</button></span>` : ''}</li>`).join('')}</ul></section>
    <section class="kartu k5 naik" style="--i:2"><div class="kartu-kepala"><h2 class="h3">${ik('tanda')}Penanda tangan sertifikat</h2></div>
      <form id="ft" class="tumpuk">${['ketua', 'direktur'].map(k => `<fieldset class="ttd-isian"><legend>${k === 'ketua' ? 'Ketua Unit Bahasa' : 'Direktur'}</legend><input class="in" name="${k}.nama" value="${e(t[k].nama)}" placeholder="Nama lengkap dan gelar" ${sup ? '' : 'disabled'}><input class="in" name="${k}.jabatan" value="${e(t[k].jabatan)}" ${sup ? '' : 'disabled'}><input class="in" name="${k}.nip" value="${e(t[k].nip)}" placeholder="NIP (opsional)" ${sup ? '' : 'disabled'}></fieldset>`).join('')}
      ${sup ? `<button class="btn kedua">${ik('centang')}Simpan penanda tangan</button>` : ''}<p class="m kecil">Nama dibekukan ke setiap sertifikat saat terbit. Untuk kekuatan hukum penuh, tanda tangan elektronik tersertifikasi (BSrE) dapat ditambahkan kemudian.</p></form></section>
    <section class="kartu k12 naik" style="--i:3"><div class="kartu-kepala"><h2 class="h3">${ik('kunci')}Pembagian kerja</h2><small class="m">Tanda centang berarti boleh. Gembok berarti boleh, tetapi tidak atas pekerjaan sendiri.</small></div>
      <div class="t"><table class="tabel matriks"><thead><tr><th>Pekerjaan</th><th>Super admin</th><th>Admin</th></tr></thead><tbody>${Object.entries(K).map(([k, n]) => { const dua = ['bank.telaah', 'skema.sah', 'sertifikat.terbit'].includes(k); return `<tr><td>${e(n.replace(/ \(bukan.*\)/, ''))}</td>${['super', 'admin'].map(p => `<td>${D.kuasaPeran[p].includes(k) ? `<span class="ya">${ik(dua ? 'kunci' : 'centang')}</span>` : '<span class="tidak">–</span>'}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div></section>
  </div>`;
  if (!sup) return;
  const ubah = async b => { const r = await post('/api/staf/akun/ubah', b); return r; };
  $$('[data-peran]').forEach(b => b.onclick = coba(async () => { await ubah({ id: b.dataset.peran, peran: b.dataset.ke }); kabar('Peran diubah.'); muat(); }));
  $$('[data-aktif]').forEach(b => b.onclick = coba(async () => { await ubah({ id: b.dataset.aktif, aktif: b.dataset.ke === '1' }); kabar('Status akun diubah.'); muat(); }));
  $$('[data-kode]').forEach(b => b.onclick = coba(async () => { const r = await ubah({ id: b.dataset.kode, kodeBaru: true }); tampilKode(b.dataset.kode, r.kode); }));
  $('#ft').onsubmit = coba(async () => { const v = isian($('#ft')), x = { ketua: {}, direktur: {} }; for (const [k, val] of Object.entries(v)) { const [a, b] = k.split('.'); x[a][b] = val; } await post('/api/staf/ttd', x); kabar('Penanda tangan tersimpan.'); muat(); });
  $('#ba').onclick = () => {
    const d = laci({ judul: 'Tambah akun', sub: 'Kode akses tampil sekali. Serahkan langsung kepada pemiliknya.', lebar: 520, isi: `<form id="fa" class="tumpuk"><label class="ruas"><span>Nama lengkap</span><input class="in" name="nama" required></label><label class="ruas"><span>Nama pengguna</span><input class="in" name="id" required pattern="[a-z0-9._\\-]{3,24}" placeholder="huruf kecil, mis. rina.ub"></label><label class="ruas"><span>Jabatan</span><input class="in" name="jabatan" placeholder="mis. Dosen Bahasa Inggris"></label>
      <div class="ruas"><span>Peran</span><div class="pilih-kartu dua"><label><input type="radio" name="peran" value="admin" checked><span>${ik('tanda')}<b>Admin</b><small>Menulis soal, membuat dan mengawasi sesi, impor peserta, analitik.</small></span></label><label><input type="radio" name="peran" value="super"><span>${ik('kunci')}<b>Super admin</b><small>Semua, termasuk telaah, skema, sertifikat, akun, audit.</small></span></label></div></div></form>`, kaki: `<button class="btn kedua" data-tutup>Batal</button><button class="btn utama" id="ok">${ik('centang')}Buat akun</button>` });
    $('#ok', d).onclick = coba(async () => { const f = $('#fa', d); if (!f.reportValidity()) return; const r = await post('/api/staf/akun', isian(f)); d.tutup(); tampilKode(r.id, r.kode); });
  };
  function tampilKode(id, kode) { const d = laci({ judul: 'Kode akses baru', sub: 'Catat sekarang. Kode ini tidak dapat dilihat lagi.', lebar: 460, isi: `<div class="kode-baru"><small>Nama pengguna</small><code>${e(id)}</code><small>Kode akses</small><code class="besar">${e(kode)}</code><button class="btn kedua" id="sl">${ik('salin')}Salin</button></div>`, kaki: `<button class="btn utama" data-tutup>Selesai</button>` }); $('#sl', d).onclick = () => { navigator.clipboard?.writeText(`${id} / ${kode}`); kabar('Disalin.'); }; d.addEventListener('close', muat); }
}
