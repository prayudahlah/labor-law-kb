# Azure Container Apps Deployment

Deployment ini menjalankan Labor Law KB di Azure Container Apps dengan biaya minimal:
dua Container App dalam mode scale-to-zero, image publik gratis di GitHub Container
Registry (GHCR), tanpa Azure Container Registry, tanpa Log Analytics workspace, dan
tanpa custom domain.

## Status deployment

| Item | Nilai |
|---|---|
| Subscription | Azure for Students (`a28e644f-a639-4dbe-8b4a-73812067e491`) |
| Tenant | `8f1dbc3e-9577-46d5-9248-b5669a8e83dd` |
| Resource group | `rg-laborlawkb` (`southeastasia`) |
| Environment | `cae-laborlawkb` |
| Backend app | `laborlawkb-backend` |
| Frontend app | `laborlawkb-frontend` |
| URL publik | https://laborlawkb-frontend.blackcoast-90427311.southeastasia.azurecontainerapps.io/ |
| URL backend | https://laborlawkb-backend.blackcoast-90427311.southeastasia.azurecontainerapps.io/ |
| Workflow image | `.github/workflows/azure-images.yml` (branch `deploy/azure-container-apps`) |
| Image backend | `ghcr.io/prayudahlah/labor-law-kb-backend:latest` |
| Image frontend | `ghcr.io/prayudahlah/labor-law-kb-frontend:latest` |

Kode aplikasi yang di-deploy berasal dari `dev` / `d731af6` (commit terbaru saat
deployment) ditambah konfigurasi deployment di branch `deploy/azure-container-apps`.

## Arsitektur

```text
Browser
  │ HTTPS (managed certificate, *.azurecontainerapps.io)
  ▼
[laborlawkb-frontend]  external ingress :80   0.25 vCPU / 0.5 GiB   min 0, max 1
  nginx: SPA + reverse proxy /health, /chat, /infer, /ketentuan, /dokumen
  │ HTTPS ke FQDN backend
  ▼
[laborlawkb-backend]   external ingress :8080 1.0 vCPU / 2.0 GiB    min 0, max 1
  Spring Boot + OWLAPI/Openllet + Jena
```

Catatan: environment Container Apps yang terbentuk berperilaku sebagai environment
Express (menolak `allowInsecure` dan tidak menyediakan routing internal antar-app),
sehingga kedua app memakai ingress eksternal dengan HTTPS. Frontend tetap memanggil
backend lewat reverse proxy same-origin di nginx, jadi browser tidak perlu CORS.
Jika isolasi backend privat dibutuhkan, buat environment standard terlebih dahulu lalu
ubah backend menjadi `--ingress internal`.

## Environment variables

Backend:

| Nama | Nilai |
|---|---|
| `KB_ONTOLOGY_DIR` | `/app/ontology` |
| `KB_DATA_DIR` | `/app/data` |
| `KB_CALC_MODE` | `auto` |
| `JAVA_TOOL_OPTIONS` | `-XX:MaxRAMPercentage=70` |
| `LLM_BASE_URL` | opsional |
| `LLM_API_KEY` | opsional, gunakan Container App secret `llm-api-key` |
| `LLM_MODEL_ROUTER` | opsional |
| `LLM_MODEL_NARASI` | opsional |

Frontend:

| Nama | Nilai |
|---|---|
| `BACKEND_ORIGIN` | `https://laborlawkb-backend.blackcoast-90427311.southeastasia.azurecontainerapps.io` |

Template nginx Azure ada di `frontend/nginx.azure.conf.template`; `BACKEND_ORIGIN`
di-substitusi saat container start oleh entrypoint nginx. Image frontend dibangun dari
`frontend/Dockerfile.azure` (Dockerfile Compose yang lama tidak diubah).

## Mengaktifkan LLM

Tanpa kredensial LLM, backend tetap berjalan memakai fallback heuristik dan narasi
non-LLM. Untuk mengaktifkan LLM tanpa rebuild:

```powershell
az containerapp secret set -g rg-laborlawkb -n laborlawkb-backend `
  --secrets "llm-api-key=<API_KEY>"

az containerapp update -g rg-laborlawkb -n laborlawkb-backend `
  --set-env-vars `
    "LLM_BASE_URL=<BASE_URL>" `
    "LLM_MODEL_ROUTER=<MODEL_ROUTER>" `
    "LLM_MODEL_NARASI=<MODEL_NARASI>" `
    "LLM_API_KEY=secretref:llm-api-key"
```

## Build dan redeploy image

Workflow `.github/workflows/azure-images.yml` membangun image backend dan frontend
lalu push ke GHCR setiap ada push ke branch `deploy/azure-container-apps` (atau
`workflow_dispatch`). Workflow memakai `GITHUB_TOKEN` dengan `packages: write`;
package GHCR saat ini bisa ditarik anonim.

Setelah image baru tersedia, buat revision baru:

```powershell
az containerapp update -g rg-laborlawkb -n laborlawkb-backend `
  --image ghcr.io/prayudahlah/labor-law-kb-backend:latest --revision-suffix "$(Get-Date -Format yyyyMMddHHmm)"
az containerapp update -g rg-laborlawkb -n laborlawkb-frontend `
  --image ghcr.io/prayudahlah/labor-law-kb-frontend:latest --revision-suffix "$(Get-Date -Format yyyyMMddHHmm)"
```

## Smoke test

```powershell
$base = "https://laborlawkb-frontend.blackcoast-90427311.southeastasia.azurecontainerapps.io"
curl.exe -fsS "$base/health"
curl.exe -fsS "$base/chat/contoh"
curl.exe -fsS "$base/dokumen/templates"
curl.exe -fsS -X POST "$base/infer" -H "Content-Type: application/json" `
  -d '{"topik":"PHK","fakta":{"masaKerjaBulan":120,"upahBulanan":5000000,"bentukHubunganKerja":"PKWTT","alasanPHK":"EfisiensiRugi"}}'
```

Respons `/infer` yang benar memiliki `nominal` `42500000` (Rp42.500.000).

## Kontrol biaya

- `minReplicas: 0`, `maxReplicas: 1` di kedua app → biaya idle nol (di luar free grant).
- Free grant Azure Container Apps per subscription per bulan: 180.000 vCPU-detik,
  360.000 GiB-detik, 2 juta request. Backend 1 vCPU/2 GiB ≈ 50 jam aktif gratis;
  frontend 0.25 vCPU/0.5 GiB ≈ 200 jam aktif gratis.
- Environment dibuat dengan `--logs-destination none` sehingga tidak ada Log Analytics
  workspace yang ditagih. Log runtime tetap bisa dilihat live dengan
  `az containerapp logs show -g rg-laborlawkb -n <app> --follow`.
- Image publik di GHCR (gratis); tidak ada Azure Container Registry ($5/bulan).
- HTTPS memakai domain dan managed certificate bawaan ACA (gratis).
- Untuk demo yang butuh respons instan, sementara naikkan replica lalu kembalikan ke 0:

```powershell
az containerapp update -g rg-laborlawkb -n laborlawkb-backend --min-replicas 1
# selesai demo:
az containerapp update -g rg-laborlawkb -n laborlawkb-backend --min-replicas 0
```

## Rollback / hapus semua resource

```powershell
az group delete -n rg-laborlawkb --yes --no-wait
```
