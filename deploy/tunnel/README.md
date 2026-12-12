# Cloudflare Tunnel Deployment

Konfigurasi ini menyiapkan LawKB di `laborlaw.prayudahlah.dev` lewat Cloudflare
Tunnel. Cloudflare menangani HTTPS; origin hanya HTTP di loopback.

## Status host saat ini

- `cloudflared` 2026.10.2 terpasang di `/usr/bin/cloudflared`.
- Tidak ada service `cloudflared`, tidak ada `~/.cloudflared/config.yml`, dan
  tidak ada `cert.pem`. Tunnel belum terkonfigurasi untuk HTTP.
- Proses `tunnel-client` yang berjalan adalah tunnel MCP
  `filesystem-mcp.service`, bukan cloudflared HTTP. Jangan dipakai ulang.
- Port 3000 sedang dipakai stack lama `docker-compose.yml`. Hentikan stack itu
  sebelum menyalakan stack tunnel.

## Isi

- `docker-compose.yml`: backend tanpa port publik, frontend hanya
  `127.0.0.1:3000:80`, memori backend 768 MiB, CPU 2, frontend 128 MiB.
- `nginx.conf`: HTTP origin, SPA fallback, proxy API, body 1 MiB, rate limit,
  security header, `Cache-Control: no-store` untuk API.
- `.env.example`: contoh rahasia LLM.

## Menyalakan stack

```bash
cd /home/prayudahlah/projects/college/kbr/project/labor-law-kb

# Hentikan stack lama agar port 3000 bebas. File compose owner tidak diubah.
docker compose stop

# Siapkan rahasia. Pilih salah satu:
cp deploy/tunnel/.env.example deploy/tunnel/.env
chmod 600 deploy/tunnel/.env
# atau, untuk memakai konfigurasi LLM yang sudah ada:
# ln -s ../../.env deploy/tunnel/.env

docker compose -f deploy/tunnel/docker-compose.yml up -d --build
docker compose -f deploy/tunnel/docker-compose.yml ps
```

Cek port:

```bash
ss -ltnp | grep ':3000'
# harus 127.0.0.1:3000, bukan 0.0.0.0:3000
```

## Smoke test

```bash
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/
curl -fsS http://127.0.0.1:3000/health
curl -fsS http://127.0.0.1:3000/dokumen/templates | jq 'length'      # 9
curl -fsS http://127.0.0.1:3000/ketentuan/dokumen | jq 'length'      # 11
curl -fsS -X POST http://127.0.0.1:3000/dokumen \
  -H 'Content-Type: application/json' \
  -d @review-wp06c/validasi/cq6-phk.json | jq '.nilai.nominal_total' # 42500000
```

## Cloudflare route

### Jika tunnel dikelola lewat dashboard

Buat atau pilih tunnel, lalu tambahkan public hostname:

| Field | Nilai |
|---|---|
| Subdomain | `laborlaw` |
| Domain | `prayudahlah.dev` |
| Path | kosong |
| Service type | `HTTP` |
| URL | `127.0.0.1:3000` |
| HTTP Host Header | kosong atau `laborlaw.prayudahlah.dev` |

Jangan mengubah hostname lain di tunnel yang sama.

### Jika tunnel dikelola lokal

Tambahkan aturan ingress ini sebelum aturan catch-all terakhir. Jangan mengganti
aturan yang sudah ada.

```yaml
ingress:
  - hostname: laborlaw.prayudahlah.dev
    service: http://127.0.0.1:3000
  # aturan lama tetap dipertahankan
  - service: http_status:404
```

Lalu jalankan tunnel yang sudah ada. Jangan membuat tunnel baru bila tunnel lama
masih dipakai.

## Access policy

Buat aplikasi Access sebelum route dibuka ke publik:

- Tipe: Self-hosted.
- Domain: `laborlaw.prayudahlah.dev`.
- Path: kosong. Ini melindungi seluruh hostname, termasuk `/health`, `/dokumen`,
  `/ketentuan`, `/chat`, dan `/infer`.
- Policy: Allow.
- Include: daftar email validator yang disetujui.
- Login method: One-time PIN.
- Session duration: sesuaikan kebutuhan validasi.

Jika dashboard menyediakan validasi Access di sisi tunnel, aktifkan untuk
hostname ini. Untuk konfigurasi lokal, bila memakai Access, tambahkan
`originRequest.access` sesuai tim dan AUD aplikasi. Jangan mengandalkan
pemblokiran di aplikasi saja.

## Batasan rate limit

Nginx membatasi 8 permintaan per detik per alamat sumber dengan burst 16 dan
maksimal 10 koneksi. Karena header IP klien tidak dipercaya, batas ini bersifat
agregat untuk trafik tunnel, bukan per pengguna. Untuk pembatasan per pengguna,
gunakan Cloudflare Rate Limiting atau Access.

## Rollback

```bash
docker compose -f deploy/tunnel/docker-compose.yml down
docker compose up -d
```

## Jangan di-commit

- `deploy/tunnel/.env`
- kredensial tunnel
- token atau API key
- sertifikat atau file review
