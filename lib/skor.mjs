// Penilaian: murni, tanpa DB. Semua angka di sini dihitung server, tidak pernah peramban.
export const CETAK_BIRU_ITP = [
  { bagian: 'L', nama: 'Listening Comprehension', menit: 35, part: [['A', 30], ['B', 8], ['C', 12]] },
  { bagian: 'S', nama: 'Structure and Written Expression', menit: 25, part: [['S1', 15], ['S2', 25]] },
  { bagian: 'R', nama: 'Reading Comprehension', menit: 55, part: [['R', 50]] },
];
export const RENTANG = { L: [31, 68], S: [31, 68], R: [31, 67] };
export const jumlahBagian = b => b.part.reduce((a, p) => a + p[1], 0);

// Galat baku binomial Lord untuk jumlah benar
export const sem = (x, n) => (n > 1 ? Math.sqrt((x * (n - x)) / (n - 1)) : 0);

function skalaBagian(sk, bg, x, n) {
  if (sk.jenis === 'tabel') {
    const t = sk.tabel?.[bg];
    if (!Array.isArray(t) || t.length !== n + 1) return null; // tabel hanya sah untuk panjang formulirnya
    const i = Math.max(0, Math.min(n, x)), a = Math.floor(i), b = Math.ceil(i);
    return t[a] + (t[b] - t[a]) * (i - a);
  }
  const [lo, hi] = RENTANG[bg];
  return lo + (hi - lo) * Math.max(0, Math.min(1, x / n));
}

export function periksaSkema(sk) {
  const g = [];
  if (!['persen', 'linear', 'tabel'].includes(sk?.jenis)) g.push('Jenis skema tidak dikenal.');
  if (sk?.jenis === 'persen') {
    const w = sk.bobot || {};
    if (!['L', 'S', 'R'].every(k => Number.isFinite(w[k]) && w[k] >= 0) || w.L + w.S + w.R <= 0) g.push('Bobot L, S, R harus angka dan jumlahnya lebih dari nol.');
  }
  if (sk?.jenis === 'tabel') for (const b of ['L', 'S', 'R']) {
    const t = sk.tabel?.[b];
    if (!Array.isArray(t) || t.length < 2) { g.push(`Tabel ${b} belum diisi.`); continue; }
    if (t.some((v, i) => !Number.isFinite(v) || v < RENTANG[b][0] || v > RENTANG[b][1] || (i && v < t[i - 1]))) g.push(`Tabel ${b} harus naik dan berada di ${RENTANG[b].join('-')}.`);
  }
  if (!String(sk?.sumber || '').trim()) g.push('Sumber atau dasar skema wajib diisi.');
  const lv = sk?.level;
  if (!Array.isArray(lv) || !lv.length || lv.some((l, i) => !l.nama || !Number.isFinite(l.min) || (i && l.min <= lv[i - 1].min))) g.push('Jenjang harus diurutkan dari batas terendah.');
  return g;
}

// benar = {L:[x,n],S:[x,n],R:[x,n]}
export function hitung(sk, benar) {
  const bg = {}; let gagal = '';
  for (const b of ['L', 'S', 'R']) {
    const [x, n] = benar[b] || [0, 0];
    if (!n) { gagal = `Bagian ${b} tidak ada di formulir.`; bg[b] = { x, n, skala: null }; continue; }
    const e = sem(x, n);
    if (sk.jenis === 'persen') { bg[b] = { x, n, skala: 100 * x / n, galat: 100 * e / n }; continue; }
    const s = skalaBagian(sk, b, x, n);
    if (s === null) { gagal = `Tabel ${b} tidak cocok dengan formulir ${n} soal.`; bg[b] = { x, n, skala: null }; continue; }
    const a = skalaBagian(sk, b, x - e, n), z = skalaBagian(sk, b, x + e, n);
    bg[b] = { x, n, skala: Math.round(s), galat: (z - a) / 2 };
  }
  if (gagal) return { bagian: bg, total: null, alasan: gagal };
  let total, galat;
  if (sk.jenis === 'persen') {
    const w = sk.bobot, W = w.L + w.S + w.R;
    total = Math.round(['L', 'S', 'R'].reduce((a, b) => a + w[b] * bg[b].skala, 0) / W);
    galat = Math.sqrt(['L', 'S', 'R'].reduce((a, b) => a + (w[b] * bg[b].galat / W) ** 2, 0));
  } else {
    total = Math.round((bg.L.skala + bg.S.skala + bg.R.skala) * 10 / 3);
    galat = Math.sqrt(['L', 'S', 'R'].reduce((a, b) => a + bg[b].galat ** 2, 0)) * 10 / 3;
  }
  let level = null;
  for (const l of sk.level) if (total >= l.min) level = l.nama;
  const batas = sk.level.filter(l => Math.abs(total - l.min) <= galat).map(l => l.nama);
  return { bagian: bg, total, galat: Math.round(galat), level, dekatBatas: batas };
}

// Penguasaan keterampilan: rata-rata Beta(2,2), supaya 1 dari 1 benar tidak dibaca 100%
export const kuasa = (b, n) => (b + 2) / (n + 4);

// Analisis butir: p dan korelasi butir-total (tanpa butir itu sendiri)
export function analisisButir(baris) { // baris: [{benar:0|1, sisa:number}]
  const n = baris.length; if (!n) return { n: 0 };
  const p = baris.reduce((a, r) => a + r.benar, 0) / n;
  const m = baris.reduce((a, r) => a + r.sisa, 0) / n;
  const sd = Math.sqrt(baris.reduce((a, r) => a + (r.sisa - m) ** 2, 0) / n);
  const r = sd && p > 0 && p < 1 ? baris.reduce((a, q) => a + (q.benar - p) * (q.sisa - m), 0) / n / (sd * Math.sqrt(p * (1 - p))) : null;
  return { n, p, r };
}
