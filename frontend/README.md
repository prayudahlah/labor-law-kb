# Frontend

React 19 + Vite 7 + Tailwind 4 untuk mode Tanya Jawab dan Asistensi Dokumen.

## Jalankan

```bash
cd frontend
npm ci
npm run dev
```

Default proxy dev mengarah ke `http://localhost:8080`. Bila backend berjalan di
port lain, set target proxy tanpa mengubah URL request browser:

```bash
env VITE_PROXY_TARGET=http://localhost:8081 npm run dev
```

`VITE_API_BASE_URL` dipakai bila frontend dan backend benar-benar berbeda origin
dan backend mengizinkan CORS. Untuk dev biasa, pakai `VITE_PROXY_TARGET` agar
request tetap relatif dan melewati proxy Vite.

## Build

```bash
npm run build
npm run typecheck
```

## Alur dokumen

- `GET /ketentuan/dokumen` menyediakan sebelas preset ontology di backend.
- `GET /dokumen/templates` menyediakan sembilan template schema v1.
- UI hanya menampilkan preset yang punya template otomatis, yaitu enam kategori.
- Daftar kategori diturunkan dari katalog template, bukan daftar terpisah.
- Preset dengan satu template memilih varian otomatis.
- Preset dengan beberapa template menampilkan pemilih varian.
- Form dibangun dari `GET /dokumen/templates/{kode}`.
- `POST /dokumen` mengembalikan draf penuh, nilai turunan, referensi, dan
  peringatan.
- Riwayat lama tanpa template tetap dapat dibuka, tetapi tidak ada entry point
  baru untuk membuat dokumen manual.
- Riwayat menyimpan `templateKode` agar varian yang dibuka kembali tidak tertukar.

Draf dari backend adalah sumber awal editor. Salin, unduh Markdown, dan simpan
riwayat memakai isi editor saat ini, bukan draf lama.

## Export Word dan PDF

Editor menyediakan menu `Unduh` dengan tiga format:

- `Word (.docx)`
- `PDF (.pdf)`
- `Markdown (.md)`

Export dibuat di browser, bukan di backend. Dependensi `docx` 9.16.2 (MIT) dan
`jspdf` 4.2.1 (MIT) dimuat secara lazy saat pertama kali dipakai, sehingga alur
chat dan inferensi tidak ikut membawa bundle export.

Sumber isi export adalah `teksDokumen()` yang sama dengan tombol Salin dan
Unduh Markdown. Untuk dokumen schema v1, ini adalah isi editor penuh. Untuk
dokumen manual, header opsional yang sedang aktif ikut disertakan.

DOCX dan PDF selalu menyertakan `Draf, bukan nasihat hukum.` Bila pengguna
menghapus disclaimer dari editor, export menambahkannya kembali satu kali.
Markdown mengikuti isi editor apa adanya.

Format yang didukung: judul, heading, paragraf, baris baru, bullet, numbered
list, teks rujukan, dan blok tanda tangan. PDF memakai A4, margin, teks
selectable, dan pagination. Karakter dash tipografis dinormalisasi menjadi
tanda hubung di PDF. DOCX tetap mempertahankan teks Unicode.

## Privasi riwayat

Tombol `Simpan` menyimpan draf dan fakta dokumen ke `localStorage` browser ini
agar bisa dibuka lagi dari Riwayat. Tidak ada penyimpanan dokumen di server.
Gunakan data sintetis untuk demo akademik. Hapus entri lewat tombol hapus di
Riwayat atau `Hapus semua`.

## Batasan export

- Belum ada export ke format lain.
- Belum ada tanda tangan elektronik.
- Parser export hanya menangani Markdown sederhana yang dipakai template.
- Tampilan belum pixel-identik dengan dokumen legal formal.
- PDF memakai font standar sehingga dash tipografis dinormalisasi.
- File export tidak disimpan otomatis di server.
