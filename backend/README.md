# Backend Java

Backend Java untuk KB hukum ketenagakerjaan. Endpoint `/infer`, `/ketentuan`,
`/chat`, dan `/dokumen` sudah aktif. Backend Python lama diarsipkan di
`backend-python/`.

## Prasyarat

- Java 21
- Maven 3.10+
- Docker dan Docker Compose

## Jalankan lokal

```bash
cd backend
KB_ONTOLOGY_DIR=../ontology KB_DATA_DIR=../data mvn spring-boot:run
```

Cek:

```bash
curl localhost:8080/health
```

## Jalankan dengan Docker

Dari root repo:

```bash
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend: http://localhost:8080
- Health lewat frontend: http://localhost:3000/health

Cek:

```bash
curl localhost:3000/health
```

## Endpoint

- `GET /health`
- `POST /infer`
- `POST /ketentuan`
- `GET /ketentuan/dokumen`
- `POST /chat`
- `GET /dokumen/templates`
- `GET /dokumen/templates/{kode}`
- `POST /dokumen`

Kontrak dokumen, daftar template, validasi, dan contoh request/response ada di
`DOKUMEN_API.md`.

Contoh:

```bash
curl -X POST localhost:8080/infer \
  -H 'Content-Type: application/json' \
  -d '{"topik":"PHK","fakta":{"masaKerjaBulan":120,"upahBulanan":5000000,"alasanPHK":"EfisiensiRugi"}}'
```

## Test

```bash
cd backend
mvn test
```

## CI

`.github/workflows/backend.yml` menjalankan `mvn test`, build frontend,
dan build kedua image Docker.

## Struktur

```
src/main/java/ac/id/uns/kbr/
  KbApplication.java
  api/          controller dan DTO
  config/       konfigurasi bertipe
  dokumen/      registry template, validasi, referensi, renderer
  kb/           ontology, reasoner, retrieval, perhitungan, chat
  validation/   validasi request dan kasus
src/main/resources/dokumen/templates/   tujuh template schema v1
```

## Status

- [x] Skeleton Spring Boot
- [x] `/health`
- [x] Docker dan compose
- [x] Kontrak API
- [x] Fixture golden case
- [x] Spike OWL API + Openllet
- [x] Spike SWRL `swrlb`
- [x] `CalculationProvider` dengan pembaca output SWRL dan fallback Java legacy
- [x] 30 rule SWRL kalkulasi (`ontology/core/swrl-kalkulasi.rdf`)
- [x] Uji parity SWRL vs Java (`SwrlKalkulasiTest`)
- [x] `/infer`, `/ketentuan`, `/chat`, `/dokumen`
- [x] Tujuh template dokumen schema v1 dan endpoint metadata
- [x] Full stack Docker dan nginx
- [x] CI test dan build image

Kontrak input/output SWRL ada di `KB_CONTRACT.md`. Mode perhitungan diatur
lewat `kb.calculation.mode` (`auto`, `swrl`, `java`). Default `auto`; `swrl`
untuk demo tanpa fallback, dan `java` legacy. Rule digenerate dengan
`uv run python scripts/build_swrl.py`.

