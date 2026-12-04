// Layanan Google tanpa pustaka tambahan: akun layanan (JWT), Text-to-Speech, Drive, Sheets.
// Kunci akun layanan hanya ada di variabel lingkungan server, tidak pernah dikirim ke peramban.
import { createSign } from 'node:crypto';

let tok = { v: null, sampai: 0, email: null };

export function google(env = process.env) {
  const raw = (env.GOOGLE_SA_JSON || '').trim(); if (!raw) return null;
  let k; try { k = JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString()); } catch { throw new Error('GOOGLE_SA_JSON tidak terbaca. Tempel isi berkas JSON akun layanan, atau versi base64-nya.'); }
  const cakup = 'https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/spreadsheets';

  async function token() {
    if (tok.v && tok.email === k.client_email && tok.sampai > Date.now() + 60e3) return tok.v;
    const now = Math.floor(Date.now() / 1000), b = o => Buffer.from(JSON.stringify(o)).toString('base64url');
    const isi = b({ alg: 'RS256', typ: 'JWT' }) + '.' + b({ iss: k.client_email, scope: cakup, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
    const tanda = createSign('RSA-SHA256').update(isi).sign(k.private_key, 'base64url');
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: isi + '.' + tanda }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('Google menolak akun layanan: ' + (j.error_description || j.error || r.status));
    tok = { v: j.access_token, sampai: Date.now() + j.expires_in * 1000, email: k.client_email }; return tok.v;
  }
  async function panggil(url, { method = 'GET', json, body, headers = {} } = {}) {
    const r = await fetch(url, { method, headers: { authorization: 'Bearer ' + await token(), ...(json ? { 'content-type': 'application/json' } : {}), ...headers }, body: json ? JSON.stringify(json) : body, signal: AbortSignal.timeout(25000) });
    const t = await r.text(); let j = {}; try { j = t ? JSON.parse(t) : {}; } catch { j = { mentah: t }; }
    if (!r.ok) { const e = new Error(`Google ${r.status}: ${j.error?.message || t.slice(0, 160)}`); e.status = r.status; throw e; }
    return j;
  }

  // ---- Text-to-Speech: satu permintaan per giliran bicara, hasil MP3 disambung bingkai demi bingkai
  async function ucap(ssml, suara, laju = 0.92) {
    const j = await panggil('https://texttospeech.googleapis.com/v1/text:synthesize', { method: 'POST', json: { input: { ssml }, voice: { languageCode: suara.slice(0, 5), name: suara }, audioConfig: { audioEncoding: 'MP3', sampleRateHertz: 24000, speakingRate: laju } } });
    return Buffer.from(j.audioContent, 'base64');
  }

  // ---- Drive: arsip audio. Folder harus berada di Shared Drive (akun layanan tidak punya kuota sendiri).
  async function unggah(nama, mime, data, folder = env.GOOGLE_DRIVE_FOLDER) {
    if (!folder) return null;
    const batas = 'kt' + Date.now(), meta = JSON.stringify({ name: nama, parents: [folder] });
    const body = Buffer.concat([Buffer.from(`--${batas}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${batas}\r\ncontent-type: ${mime}\r\n\r\n`), data, Buffer.from(`\r\n--${batas}--`)]);
    return panggil('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,webViewLink', { method: 'POST', body, headers: { 'content-type': 'multipart/related; boundary=' + batas } });
  }
  const infoFolder = (folder = env.GOOGLE_DRIVE_FOLDER) => folder ? panggil(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folder)}?supportsAllDrives=true&fields=id,name,driveId,webViewLink`) : null;

  // ---- Sheets: salinan untuk dibaca manajemen. Empat panggilan per sinkron, jauh di bawah batas 60 per menit.
  const S = id => `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}`;
  async function tulisTab(tabs, sheet = env.GOOGLE_SHEET_ID) {
    if (!sheet) return null;
    const ada = new Set((await panggil(S(sheet) + '?fields=sheets.properties.title')).sheets.map(s => s.properties.title));
    const baru = Object.keys(tabs).filter(t => !ada.has(t));
    if (baru.length) await panggil(S(sheet) + ':batchUpdate', { method: 'POST', json: { requests: baru.map(title => ({ addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } } })) } });
    const nama = Object.keys(tabs).map(t => `'${t.replace(/'/g, "''")}'`);
    await panggil(S(sheet) + '/values:batchClear', { method: 'POST', json: { ranges: nama.map(t => t + '!A:Z') } });
    await panggil(S(sheet) + '/values:batchUpdate', { method: 'POST', json: { valueInputOption: 'RAW', data: Object.values(tabs).map((values, i) => ({ range: nama[i] + '!A1', values })) } });
    return { url: `https://docs.google.com/spreadsheets/d/${sheet}`, tab: Object.keys(tabs).length };
  }
  // tab yang diisi manusia: dibuat sekali beserta judul kolom, lalu tidak pernah dikosongkan oleh aplikasi
  async function tabMasukan(title, judul, sheet = env.GOOGLE_SHEET_ID) {
    if (!sheet) return false;
    const ada = (await panggil(S(sheet) + '?fields=sheets.properties.title')).sheets.some(s => s.properties.title === title);
    if (ada) return false;
    await panggil(S(sheet) + ':batchUpdate', { method: 'POST', json: { requests: [{ addSheet: { properties: { title, index: 0, gridProperties: { frozenRowCount: 1 } } } }] } });
    await panggil(S(sheet) + `/values/${encodeURIComponent(`'${title}'!A1`)}?valueInputOption=RAW`, { method: 'PUT', json: { values: [judul] } });
    return true;
  }
  async function bacaTab(tab, sheet = env.GOOGLE_SHEET_ID) {
    if (!sheet) return null;
    return (await panggil(S(sheet) + `/values/${encodeURIComponent(`'${tab}'!A:C`)}`)).values || [];
  }

  return { email: k.client_email, proyek: k.project_id, folder: env.GOOGLE_DRIVE_FOLDER || null, sheet: env.GOOGLE_SHEET_ID || null, panggil, ucap, unggah, infoFolder, tulisTab, bacaTab, tabMasukan };
}
