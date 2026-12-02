// Fungsi Vercel: semua /api/* masuk ke sini. Satu instans dipakai ulang selama hangat.
import { buat } from '../server.mjs';
let app;
export default async function (req, res) {
  try { app ||= buat({ contoh: false }); return (await app).urus(req, res); }
  catch (e) { app = null; console.error(e); res.statusCode = 503; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ galat: 'Server belum siap. Periksa variabel TURSO_DATABASE_URL dan TURSO_AUTH_TOKEN.' })); }
}
export const config = { maxDuration: 60 };
