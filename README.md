# Kerangka perangkat ajar

Perlu Node 24+. Jalankan `npm install`, lalu `npm start`, dan buka http://localhost:4173. Uji dengan `npm test`.

## Versi web (Vercel)

`npm run build` membuat situs statis di `dist/`. Vercel membaca `vercel.json`, jadi cukup impor repo ini tanpa mengubah pengaturan. Versi ini berjalan tanpa akun dan tanpa AI: dokumen disusun dari templat, dan data kelas tersimpan di browser.

Akun dan AI hanya ada di `server.js`, yang menyimpan data di SQLite. Hosting tanpa penyimpanan tetap, termasuk Vercel, perlu database terpisah untuk itu.

## Server lengkap

Penyusun AI opsional: salin `.env.example` ke `.env`, lalu `ant auth login` dan isi `AI_ENABLED=1`, atau isi `ANTHROPIC_API_KEY` (ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart). Model `claude-opus-5-6` memerlukan retensi data 30 hari. Tanpa AI, dokumen memakai templat.

- `lib/templates.js`: isi templat dan validasi data kelas.
- `lib/ai.js`: perintah dan format hasil AI.
- `lib/accounts.js`: akun, sesi, dan batas AI (SQLite di `data/`).
- `public/app/js/store.js`: data kelas, tersimpan per akun di browser.
- `npm run reset-password -- email`: buat kata sandi sementara.

Belum ada: pembayaran, verifikasi email, reset kata sandi mandiri, sinkronisasi antarperangkat, dan konten capaian resmi.
Sebelum online: pasang HTTPS, isi `COOKIE_SECURE=1`, dan `TRUST_PROXY=1` bila di balik proxy.
