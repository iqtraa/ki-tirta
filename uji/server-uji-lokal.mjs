// Server lokal sekali pakai untuk mencoba uji/beban-online.mjs: data contoh + bank penuh berstatus siap.
// Perlu tools/bank-penuh.mjs, yang sengaja tidak ada di repo karena berisi soal ujian dan kuncinya.
//   node uji/server-uji-lokal.mjs   -> mencetak alamat; kode sa1 ditulis ke berkas sementara (bukan ke layar)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buat } from '../server.mjs';
import { BANK, seimbang } from '../tools/bank-penuh.mjs';

const berkas = path.join(os.tmpdir(), `kt-uji-lokal-${Date.now()}.db`);
const a = await buat({ berkas, contoh: true, env: {} });
const q = [];
seimbang(BANK).forEach((s, j) => {
  const id = 'n' + j;
  if (s.bagian === 'L') q.push(['insert or ignore into berkas(id,mime,data,ukuran,cap,asal,jam) values(?,?,?,?,?,?,?)', 'aud-' + id, 'audio/mpeg', Buffer.alloc(90000, 1), 90000, null, 'uji', Date.now()]);
  q.push(['insert into bank(id,bagian,part,kolam,judul,stimulus,audio,status,penulis,penelaah) values(?,?,?,?,?,?,?,?,?,?)', id, s.bagian, s.part, 'ujian', s.judul, s.stimulus, s.bagian === 'L' ? 'aud-' + id : null, 'siap', 'sa1', 'sa2']);
  s.butir.forEach((x, i) => q.push(['insert into butir values(?,?,?,?,?,?,?,?,?)', `${id}-${i + 1}`, id, i + 1, x[0], JSON.stringify(x[1]), x[2], x[3], x[4], x[5]]));
});
await a.batch(q);
await new Promise(r => a.server.listen(5199, '127.0.0.1', r));
fs.writeFileSync(path.join(os.tmpdir(), 'kt-uji-lokal-kode.txt'), (await a.satu("select kode from akun where id='sa1'")).kode);
console.log('Server uji lokal siap di http://127.0.0.1:5199 (' + berkas + ')');
