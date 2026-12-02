# Catatan kerja Ki-Tirta

## 2 Desember 2026: persiapan online
Selesai:
- Audio ujian diunduh tersegel (AES-256-GCM) ke memori; kunci dikirim saat tombol putar ditekan. Tidak ada berkas MP3/WAV.
- Editor: bug pratinjau kosong diperbaiki; Studio suara (giliran Pria/Wanita, Dengarkan contoh, audio otomatis saat simpan).
- Halaman Google & suara (super admin), tombol Ambil dari Sheets di Peserta.
- Kode ruang 4 angka berganti tiap 30 detik untuk sesi berpengawas, bisa layar penuh di proyektor.
- Basis data Turso/libSQL; deploy Vercel: `api/index.mjs`, `vercel.json`, `.vercelignore`, `tools/siapkan.mjs`.
- Uji: `node --test uji/uji.mjs` 15/15; `node uji/beban.mjs 150` lolos (tanpa galat, skor dan audio utuh).

Google Cloud pengelola (dicek 2 Des 2026): belum ada akun penagihan dan proyek; berhak Free Trial USD 300.

Belum (langkah berikut):
1. Buat akun Turso, Google Cloud, Vercel, lalu deploy mengikuti tutorial:
   https://claude.ai/artifact/6cCchPhrK8qnc2xjGH9RGR
2. Uji kecil dan gladi bersih di situs online.
3. Lengkapi bank soal sampai cukup untuk formulir 50/40/50.
