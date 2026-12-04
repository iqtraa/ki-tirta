# Ki-Tirta: Tes, Instruksi, Refleksi, Tingkat, Atestasi

Uji, peta kemampuan, latihan berjenjang, dan sertifikat bahasa Inggris untuk Unit Bahasa PIPB.
Nama dari Sultan Ageng Tirtayasa (Banten): saluran air ke sawah dan pelabuhan terbuka bagi banyak bangsa.
Lima jenjang: Tirta 1 Mata Air, 2 Anak Sungai, 3 Sungai, 4 Muara, 5 Samudra.

## Menjalankan
Perlu Node 24. Klik dua kali `buka-ki-seba.bat`, lalu buka http://127.0.0.1:5190. Kode akses ada di `data/KODE-AKSES.txt`
(dibuat acak saat pertama dijalankan; jangan dibagikan). Basis data: `data/ki-tirta.db`. Uji: `node --test uji/uji.mjs`.
Audio contoh dibuat ulang dengan `node tools/buat-audio.mjs` (suara Windows). Audio tim diunggah dari Bank soal.

## Peran
| Peran | Boleh |
|---|---|
| Super admin (2 orang) | Semua: telaah, sahkan skema, usul/terbit/cabut sertifikat, akun, penanda tangan, audit |
| Admin | Tulis soal, kelola sesi, pantau, peserta, analitik |

Keputusan mutu selalu diputus orang kedua (per akun): penulis ≠ penelaah, pengusul skema ≠ pengesah,
pengusul sertifikat ≠ penerbit. Minimal dua super admin aktif harus tersisa.

## Isi
| Berkas | Isi |
|---|---|
| `server.mjs` | API, jam server, peran dan kuasa, sertifikat, audio tersegel, kode ruang, rantai audit |
| `lib/db.mjs`, `lib/google.mjs`, `lib/suara.mjs` | Turso/SQLite, akun layanan Google, naskah ke audio |
| `api/index.mjs`, `vercel.json`, `tools/siapkan.mjs` | Deploy Vercel dan pengisian awal Turso |
| `lib/skor.mjs`, `lib/rakit.mjs`, `lib/contoh.mjs` | Skema nilai dan jenjang, perakitan formulir, soal contoh |
| `public/inti.js` | Kerangka, ikon, toast, laci, animasi |
| `public/mhs.js` | Beranda, peta kemampuan, latihan, riwayat, ruang ujian |
| `public/admin.js` | Konsol: ringkasan, bank, telaah, sesi, pantau, peserta, skema, sertifikat, analitik, audit, akun |

## Online: Vercel + Turso + Google
Ujian berjalan di fungsi Vercel (`api/index.mjs`) dengan basis data Turso. Google hanya pendukung: Text-to-Speech
membuat audio Listening, Sheets menerima salinan (Bank Soal tanpa isi soal dan kunci, Peserta, Hasil, Rekap Prodi, Sertifikat) dan tab "Impor Peserta" diisi pengelola lalu diambil dengan tombol Ambil dari Sheets, Drive menyimpan arsip audio.
Bila Google mati, ujian tetap berjalan.

| Variabel di Vercel | Isi |
|---|---|
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | Dari `turso db show --url` dan `turso db tokens create` |
| `KT_RAHASIA` | 64 karakter acak (`node -e "console.log(crypto.randomBytes(32).toString('hex'))"`) |
| `GOOGLE_SA_JSON` | Isi berkas kunci akun layanan (boleh base64) |
| `GOOGLE_SHEET_ID`, `GOOGLE_DRIVE_FOLDER` | ID spreadsheet dan folder (folder harus di Shared Drive), dibagikan ke email akun layanan |

Urutan: buat basis data Turso → `node tools/siapkan.mjs` dengan dua variabel Turso (kode akses ke `data/KODE-AKSES-ONLINE.txt`)
→ `vercel deploy` → isi variabel → deploy ulang → super admin membuka **Google & suara** dan menekan Uji koneksi.

## Audio ujian
- Penulis menulis naskah `Man: ...` / `Woman: ...`; audio dibuat saat draf disimpan (Google Neural2, atau suara Windows saat lokal).
- Saat masuk, perangkat mengunduh audio Listening dalam bentuk tersegel AES-256-GCM ke memori. Tidak ada berkas MP3/WAV di unduhan atau cache.
- Kunci per set baru dikirim saat tombol putar ditekan, ketika bagiannya terbuka. Pemutaran lewat Web Audio, mulai dari posisi menurut jam server.
- Sesi berpengawas meminta **kode ruang** 4 angka yang berganti tiap 30 detik di layar pengawas (bisa diproyeksikan).

## Uji beban
`node uji/beban.mjs 150`: 150 peserta mengerjakan formulir penuh dengan audio tersegel, pengawas memantau.
Memeriksa 140 jawaban per peserta, skor sesuai pola, audio terbuka utuh, dan rantai audit.

## Aturan yang dijaga uji
- Soal bagian yang belum terbuka tidak pernah dikirim; jam server yang berkuasa.
- Satu set tidak pernah terpecah; soal ujian tidak pernah masuk latihan.
- Sertifikat: formulir 50/40/50, skema disahkan, sesi berpengawas, nomor berita acara wajib, penanda tangan dibekukan.
- Skor tidak pernah disebut skor TOEFL. "linear" adalah estimasi, bukan tabel ETS.

## Batas yang diketahui
- Uji beban lokal lolos; uji sekali lagi di Vercel + Turso sebelum ujian sungguhan (jarak jaringan menambah waktu).
- Vercel Hobby hanya untuk pemakaian non-komersial dan bisa dijeda bila melebihi batas. Google TTS memerlukan tagihan aktif.
- Orang yang paham alat pengembang peramban masih bisa memutar ulang audio selama bagiannya terbuka. Pengawasan ruang tetap perlu.
- Cadangan: ekspor Turso berkala (`turso db shell <nama> .dump`).
- HP dan laptop pribadi tidak dapat dikunci halaman web; pengawasan ruang tetap perlu.
- Tanda tangan di sertifikat adalah nama yang disahkan lewat berita acara, belum TTE tersertifikasi (BSrE).
