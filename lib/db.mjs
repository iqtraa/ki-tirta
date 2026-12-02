// Lapisan basis data. Lokal: berkas SQLite. Online: Turso (libSQL, dialek SQLite yang sama).
// Tulisan berganda selalu lewat batch: satu kali kirim, atomik, tanpa transaksi interaktif.
import { createClient } from '@libsql/client';

const polos = rs => rs.rows.map(r => { const o = {}; rs.columns.forEach((c, i) => { const v = r[i]; o[c] = v instanceof ArrayBuffer ? Buffer.from(v) : v; }); return o; });
const bersih = a => a.map(v => v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v);

export function sambung({ url, authToken } = {}) {
  const c = createClient({ url, authToken, intMode: 'number' });
  const ex = (sql, args) => c.execute({ sql, args: bersih(args) });
  return {
    c,
    satu: async (sql, ...a) => polos(await ex(sql, a))[0],
    semua: async (sql, ...a) => polos(await ex(sql, a)),
    jalan: async (sql, ...a) => { const r = await ex(sql, a); return { ubah: r.rowsAffected }; },
    // daftar pernyataan [sql, ...args] dikirim sekali dan berlaku semua atau tidak sama sekali
    batch: async daftar => (await c.batch(daftar.filter(Boolean).map(([sql, ...a]) => ({ sql, args: bersih(a) })), 'write')).map(r => ({ ubah: r.rowsAffected })),
    skrip: sql => c.executeMultiple(sql),
    tutup: () => c.close(),
  };
}
