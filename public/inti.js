// Ki-Tirta: inti antarmuka (api, ikon, kerangka, dialog, animasi kecil). Tanpa pustaka luar.
export const $ = (s, e = document) => e.querySelector(s);
export const $$ = (s, e = document) => [...e.querySelectorAll(s)];
export const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const simpan = { get: k => { try { return JSON.parse(localStorage.getItem('kt.' + k)); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem('kt.' + k) : localStorage.setItem('kt.' + k, JSON.stringify(v)); } catch {} } };
export const S = { diri: simpan.get('diri'), bersih: null };
export const tgl = t => new Date(t).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
export const tglP = t => new Date(t).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
export const jamP = t => new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
export const lalu = t => { const d = (Date.now() - t) / 1000; return d < 60 ? 'baru saja' : d < 3600 ? Math.floor(d / 60) + ' menit lalu' : d < 86400 ? Math.floor(d / 3600) + ' jam lalu' : tglP(t); };
export const NB = { L: 'Listening', S: 'Structure', R: 'Reading' };
export const NBP = { L: 'Listening Comprehension', S: 'Structure & Written Expression', R: 'Reading Comprehension' };
export const PART = { A: 'Listening A · Short dialogue', B: 'Listening B · Longer conversation', C: 'Listening C · Talk', S1: 'Structure', S2: 'Written expression', R: 'Reading passage' };
export const inisial = n => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();

// ---------- api
// x-perangkat: token perangkat ujian; tanpa ini server menolak semua permintaan ruang ujian
export const kepalaApi = () => ({ authorization: 'Bearer ' + (S.diri?.token || ''), ...(S.perangkat ? { 'x-perangkat': S.perangkat } : {}) });
export async function ambilBiner(p, b) {
  let r; try { r = await fetch(p, { method: b ? 'POST' : 'GET', headers: kepalaApi(), body: b ? JSON.stringify(b) : undefined, signal: AbortSignal.timeout(30000) }); }
  catch { throw Object.assign(new Error('Server tidak terjangkau. Periksa jaringan.'), { luring: true }); }
  if (!r.ok) { const x = await r.json().catch(() => ({})); if (r.status === 401 && S.diri) keluar(); throw Object.assign(new Error(x.galat || 'Galat ' + r.status), { s: r.status }); }
  return r.blob();
}
export async function api(m, p, b) {
  let r; try { r = await fetch(p, { method: m, headers: kepalaApi(), body: b ? JSON.stringify(b) : undefined, signal: AbortSignal.timeout(30000) }); }
  catch { throw Object.assign(new Error('Server tidak terjangkau. Periksa jaringan.'), { luring: true }); }
  const x = await r.json().catch(() => ({})); if (r.ok) return x;
  if (r.status === 401 && S.diri) { keluar(); }
  throw Object.assign(new Error(x.galat || 'Galat ' + r.status), { s: r.status });
}
export const get = p => api('GET', p), post = (p, b) => api('POST', p, b || {});
export const coba = f => async ev => { ev?.preventDefault?.(); try { await f(ev); } catch (x) { kabar(x.message, 'x'); } };
export const isian = f => Object.fromEntries(new FormData(f));
export function keluar() { S.diri = null; simpan.set('diri', null); location.hash = '#/masuk'; }
export const bisa = k => S.diri?.kuasa?.includes(k);

// ---------- ikon (garis 1.8, gaya lucide, digambar ulang)
const P = {
  beranda: 'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z', peta: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14',
  latih: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01', riwayat: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2',
  sertifikat: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8.5 14 7 22l5-3 5 3-1.5-8', jam: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  keluar: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9', ringkasan: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
  bank: 'M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5', telaah: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
  sesi: 'M2 4h20v13H2zM8 21h8M12 17v4', peserta: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  skema: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6', analitik: 'M3 3v18h18M8 17v-4M13 17V8M18 17v-7',
  audit: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4', akun: 'M15.5 7.5 19 4M21 2l-2 2m-7.6 7.6a5.5 5.5 0 1 1-7.8 7.8 5.5 5.5 0 0 1 7.8-7.8zM15.5 7.5l3 3L22 7l-3-3',
  tambah: 'M12 5v14M5 12h14', cari: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3', putar: 'M7 4l13 8-13 8z',
  dengar: 'M3 18v-6a9 9 0 0 1 18 0v6M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z',
  tutup: 'M18 6 6 18M6 6l12 12', centang: 'M20 6 9 17l-5-5', panah: 'M5 12h14M12 5l7 7-7 7', kiri: 'M19 12H5M12 19l-7-7 7-7',
  awas: 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01', ubah: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  unggah: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12', lihat: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  salin: 'M9 9h13v13H9zM5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1', cetak: 'M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z',
  hp: 'M7 2h10v20H7zM11 18h2', laptop: 'M4 5h16v11H4zM2 20h20', komputer: 'M2 4h20v13H2zM8 21h8M12 17v4', bendera: 'M4 22V4s1-1 4-1 5 2 8 2 4-1 4-1v11s-1 1-4 1-5-2-8-2-4 1-4 1',
  menu: 'M3 6h18M3 12h18M3 18h18', petir: 'M13 2 3 14h9l-1 8 10-12h-9z', kunci: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16v-4M12 8h.01',
  tanda: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', unduh: 'M12 3v12M7 10l5 5 5-5M5 21h14', ombak: 'M2 12c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 17c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 7c2-2 4-2 6 0s4 2 6 0 4-2 6 0',
};
export const ik = (n, c = '') => `<svg class="ik ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n] || P.info}"/></svg>`;

// ---------- kabar (toast)
export function kabar(teks, jenis = 'ok') {
  const w = $('#kabar'), d = document.createElement('div'); d.className = 'kabar ' + jenis; d.innerHTML = ik(jenis === 'x' ? 'awas' : 'centang') + `<span>${e(teks)}</span>`;
  w.append(d); setTimeout(() => { d.classList.add('pergi'); setTimeout(() => d.remove(), 300); }, jenis === 'x' ? 6000 : 3800);
}

// ---------- laci (drawer) dan dialog
export function laci({ judul, sub = '', isi, lebar = 560, kaki = '' }) {
  const d = document.createElement('dialog'); d.className = 'laci'; d.style.setProperty('--lebar', lebar + 'px');
  d.innerHTML = `<div class="laci-kepala"><div><h2 class="h2">${judul}</h2>${sub ? `<p class="m">${sub}</p>` : ''}</div><button class="btn hantu ikon" data-tutup aria-label="Tutup">${ik('tutup')}</button></div><div class="laci-isi">${isi}</div>${kaki ? `<div class="laci-kaki">${kaki}</div>` : ''}`;
  document.body.append(d); d.showModal();
  const tutup = () => { d.classList.add('pergi'); setTimeout(() => { d.close(); d.remove(); }, 220); };
  d.addEventListener('click', ev => { if (ev.target === d || ev.target.closest('[data-tutup]')) tutup(); });
  d.addEventListener('cancel', ev => { ev.preventDefault(); tutup(); });
  d.tutup = tutup; return d;
}
// tanya: dialog kecil berisi ruas; mengembalikan nilai atau null
export function tanya(judul, ruas, { teks = '', tombol = 'Simpan', bahaya = false } = {}) {
  return new Promise(ok => {
    const d = document.createElement('dialog'); d.className = 'modal';
    d.innerHTML = `<form method="dialog"><h2 class="h2">${e(judul)}</h2>${teks ? `<p class="m">${teks}</p>` : ''}${ruas.map(([n, l, t, opsi]) => `<label class="ruas"><span>${e(l)}</span>${t === 'pilih' ? `<select name="${n}" class="in">${opsi.map(o => `<option value="${e(o[0])}">${e(o[1])}</option>`).join('')}</select>` : t === 'area' ? `<textarea name="${n}" class="in" required></textarea>` : `<input name="${n}" class="in" type="${t || 'text'}" required ${t === 'number' ? 'min="1" max="60"' : ''}>`}</label>`).join('')}
    <div class="baris kanan"><button class="btn kedua" value="n" formnovalidate>Batal</button><button class="btn ${bahaya ? 'bahaya' : 'utama'}" value="y">${e(tombol)}</button></div></form>`;
    document.body.append(d); d.showModal(); $('input,textarea,select', d)?.focus();
    d.onclose = () => { const v = d.returnValue === 'y' ? isian($('form', d)) : null; d.remove(); ok(v); };
  });
}

// ---------- animasi kecil
const kurang = matchMedia('(prefers-reduced-motion: reduce)');
export function hidupkan(akar = document) {
  // angka menghitung naik
  $$('[data-hitung]', akar).forEach(el => {
    const z = +el.dataset.hitung, d = +(el.dataset.desimal || 0); if (kurang.matches || !Number.isFinite(z)) { el.textContent = z.toFixed(d); return; }
    const t0 = performance.now(), dur = 900; const f = t => { const p = Math.min(1, (t - t0) / dur), v = z * (1 - Math.pow(1 - p, 3)); el.textContent = v.toFixed(d); if (p < 1) requestAnimationFrame(f); }; requestAnimationFrame(f);
  });
  // lampu sorot mengikuti kursor pada kartu
  $$('.sorot', akar).forEach(el => el.addEventListener('pointermove', ev => { const r = el.getBoundingClientRect(); el.style.setProperty('--x', ev.clientX - r.left + 'px'); el.style.setProperty('--y', ev.clientY - r.top + 'px'); }));
}
export const cincin = (p, { r = 44, tebal = 9, kelas = '' } = {}) => { const k = 2 * Math.PI * r; return `<svg class="cincin ${kelas}" viewBox="0 0 ${2 * r + tebal * 2} ${2 * r + tebal * 2}" aria-hidden="true"><circle cx="${r + tebal}" cy="${r + tebal}" r="${r}" class="jalur" stroke-width="${tebal}"/><circle cx="${r + tebal}" cy="${r + tebal}" r="${r}" class="isi" stroke-width="${tebal}" stroke-dasharray="${k}" style="--k:${k};--sisa:${k * (1 - Math.max(0, Math.min(1, p)))}" transform="rotate(-90 ${r + tebal} ${r + tebal})"/></svg>`; };
export const kosong = (ikon, judul, teks, aksi = '') => `<div class="kosong">${ik(ikon)}<h3 class="h3">${judul}</h3><p class="m">${teks}</p>${aksi}</div>`;
export const cip = (t, j = '') => `<span class="cip ${j}">${e(t)}</span>`;

// ---------- merek
export const MEREK = `<span class="merek"><img src="assets/logo-pipb.png" alt=""><span><b>Ki-Tirta</b><small>Unit Bahasa PIPB</small></span></span>`;

// ---------- kerangka aplikasi: sisi + bilah atas + navigasi bawah (HP)
export function kerangka({ nav, aktif, judul, isi, kanan = '' }) {
  const d = S.diri, item = n => `<a href="${n.h}" class="nav ${n.id === aktif ? 'aktif' : ''}" ${n.id === aktif ? 'aria-current="page"' : ''}>${ik(n.ik)}<span>${n.t}</span>${n.n ? `<b class="lencana">${n.n}</b>` : ''}</a>`;
  const kel = {}; for (const n of nav) (kel[n.g || ''] ||= []).push(n);
  return `<div class="shell">
  <aside class="sisi">${MEREK}<nav aria-label="Menu utama">${Object.entries(kel).map(([g, a]) => `${g ? `<div class="nav-g">${e(g)}</div>` : ''}${a.map(item).join('')}`).join('')}</nav>
  <div class="sisi-kaki"><span class="avatar">${e(inisial(d.nama))}</span><span class="min"><b>${e(d.nama)}</b><small>${e(d.jenis === 'staf' ? (d.peran === 'super' ? 'Super admin' : 'Admin') : d.nim)}</small></span><button class="btn hantu ikon" id="keluar" aria-label="Keluar" title="Keluar">${ik('keluar')}</button></div></aside>
  <div class="kolom-utama"><header class="bar"><span class="bar-merek">${MEREK}</span><div class="bar-judul">${judul}</div><div class="bar-kanan">${kanan}<span class="jam-server" id="jamServer" title="Jam server"></span><button class="btn hantu ikon hp-saja" id="keluar2" aria-label="Keluar">${ik('keluar')}</button></div></header>
  <main id="main" class="hal">${isi}</main></div>
  <nav class="bawah" aria-label="Menu">${nav.filter(n => n.bawah).map(item).join('')}</nav></div>`;
}
export function pasangKerangka() {
  for (const i of ['#keluar', '#keluar2']) { const b = $(i); if (b) b.onclick = keluar; }
  const j = $('#jamServer'); if (j) { const t = () => j.textContent = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }); t(); const h = setInterval(t, 15000); const lama = S.bersih; S.bersih = () => { clearInterval(h); lama?.(); }; }
  hidupkan();
}
