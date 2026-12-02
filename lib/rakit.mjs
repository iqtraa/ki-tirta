// Merakit formulir. Satuan undian adalah SET (stimulus beserta seluruh soalnya), tidak pernah butir tunggal.
import { createHash } from 'node:crypto';
function acakDari(benih) {
  let n = 0;
  return () => createHash('sha256').update(benih + '|' + n++).digest().readUInt32BE(0) / 2 ** 32;
}
export function acak(a, benih) {
  const r = acakDari(benih), o = a.slice();
  for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
  return o;
}
// Pilih set yang jumlah butirnya TEPAT n (subset-sum). null bila mustahil.
export function pilihTepat(sets, n) {
  const capai = new Map([[0, []]]);
  for (const s of sets) {
    for (const [k, v] of [...capai]) {
      const t = k + s.butir.length;
      if (t <= n && !capai.has(t)) capai.set(t, [...v, s]);
    }
    if (capai.has(n)) return capai.get(n);
  }
  return capai.get(n) || null;
}
/* benihIsi menentukan SET mana yang terpilih; benihUrut hanya urutan tampil.
   Ujian sertifikat memakai benihIsi yang sama untuk seluruh sesi, sebab formulir
   yang berbeda isi tidak boleh dibandingkan sebelum disetarakan. */
export function rakit(cetak, bank, benihIsi, benihUrut) {
  const kurang = [];
  const blok = cetak.map(b => {
    const sets = [];
    for (const [part, n] of b.part) {
      const pilih = pilihTepat(acak(bank.filter(s => s.bagian === b.bagian && s.part === part), benihIsi + part), n);
      if (!pilih) { kurang.push(`${b.bagian}/${part}: tidak ada susunan set yang tepat ${n} soal`); continue; }
      for (const s of acak(pilih, benihUrut + part)) sets.push({
        id: s.id, butir: s.butir.map(q => ({
          id: q.id, // Written Expression (S2) menunjuk bagian kalimat A-D: urutannya bermakna
          urut: part === 'S2' ? [0, 1, 2, 3] : acak([0, 1, 2, 3], benihUrut + q.id),
        })),
      });
    }
    return { bagian: b.bagian, nama: b.nama, menit: b.menit, sets };
  });
  return { kurang, blok };
}
// Jadwal blok dalam ms. selesaiAwal[b] hanya dipakai pada sesi tidak serentak.
export function jadwal(blok, mulai, tambahan = {}, selesaiAwal = {}) {
  let t = mulai;
  return blok.map(b => {
    const buka = t; let tutup = t + (b.menit + (+tambahan[b.bagian] || 0)) * 60000;
    if (selesaiAwal[b.bagian]) tutup = Math.min(tutup, selesaiAwal[b.bagian]);
    t = tutup; return { bagian: b.bagian, buka, tutup };
  });
}
