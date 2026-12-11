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

- `GET /ketentuan/dokumen` menyediakan sepuluh preset ontology.
- `GET /dokumen/templates` menyediakan tujuh varian template schema v1.
- Preset dengan satu template memilih varian otomatis.
- Preset dengan beberapa template menampilkan pemilih varian.
- Form dibangun dari `GET /dokumen/templates/{kode}`.
- `POST /dokumen` mengembalikan draf penuh, nilai turunan, referensi, dan
  peringatan.
- Preset tanpa template tetap memakai editor manual dan rujukan pasal.
- Riwayat menyimpan `templateKode` agar varian yang dibuka kembali tidak tertukar.

Draf dari backend adalah sumber awal editor. Salin, unduh Markdown, dan simpan
riwayat memakai isi editor saat ini, bukan draf lama.
