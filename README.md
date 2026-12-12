# KB & Reasoning Hukum Ketenagakerjaan Indonesia

Prototype knowledge base dan penalaran hak ketenagakerjaan Indonesia berbasis
OWL 2 DL (SROIQ(D)). Fakta norma dikurasi di CSV, digenerate menjadi RDF/XML,
dinalar dengan reasoner OWL 2 DL, dan nominal (pesangon, lembur, kompensasi)
dihitung di backend Java.

> Prototype edukasi. Bukan nasihat hukum.

Ontology memakai konstruktor nominal (`owl:oneOf`) dan qualified cardinality
(`owl:qualifiedCardinality`), sehingga DL expressivity terukur **SROIQ(D)**
(periksa dengan `scripts/check_expressivity.py`).

## Struktur

```
data/            CSV kanonik (generated) + extraction/ (spec, vocab, record JSON) + query audit
docs/            daftar sumber, markdown hukum hasil ekstraksi, checksum PDF
ontology/        core (T-Box/R-Box manual), meta & regulasi (generated), examples
backend/         backend Java (Spring Boot)
backend-python/  arsip backend FastAPI lama
frontend/        React + Vite
scripts/         unduh, ekstraksi, validasi/kompilasi record, build, verifikasi, katalog
```

## Format Ontologi

- **Sumber manual**: `ontology/core/*.rdf` dan `ontology/examples/*.rdf`.
- **Hasil generate dari CSV**: `ontology/meta/*.rdf` dan
  `ontology/regulasi/*.rdf`.
- **Top-level**: `ontology/ontology.rdf` (KB murni) dan `ontology/test.rdf`
  (KB + golden case).
- Seluruh file ontology memakai **RDF/XML**. Tidak ada lagi `.ttl`;
  backend akan memuat `ontology.rdf`.

## Ekstraksi Terstruktur

Fakta hukum didahulukan sebagai **Extraction Record** (JSON) yang direview,
lalu dikompilasi deterministik menjadi CSV kanonik. LLM (markdown → JSON) tidak
menulis CSV langsung; lihat `data/extraction/SPEC.md`.

```
docs/markdown/<id>.md ──LLM──► data/extraction/records/<id>.json
    ──validate──► ──compile──► data/*.csv ──build──► ontology/**/*.rdf
```

- `data/extraction/VOCAB.yaml` — satu sumber kebenaran enum (dibaca validator,
  compiler, dan `build_ontology.py`).
- `data/extraction/SPEC.md` — aturan ekstraksi untuk model LLM.
- `data/extraction/schema/extraction.schema.json` — kontrak record.

## Rule SWRL

Perhitungan hak dijalankan oleh rule SWRL di
`ontology/core/swrl-kalkulasi.rdf` (30 rule). Berkas itu **digenerate** dari
tabel kanonik, bukan diedit manual:

```bash
uv run python scripts/build_swrl.py
uv run python scripts/build_catalog.py
```

Cakupan: PHK (19 rule, termasuk UPMK 0 untuk masa kerja < 36 bulan), PKWT,
Jamsos, KIA, Lembur (5 rule), cuti tahunan, dan cuti khusus (2 rule).
Kontrak input/output ada di `backend/KB_CONTRACT.md`; di sana juga dicatat
keterbatasan SWRL (tanpa agregasi, tanpa pembulatan, tanpa negasi) dan
keputusan desainnya. Mode backend: `KB_CALC_MODE=auto` (default); `swrl` untuk
demo tanpa fallback, dan `java` adalah jalur legacy.

`scripts/check_ontology.py` memakai HermiT yang tidak mendukung semua builtin
`swrlb`; jalankan dengan `--tanpa-swrl`. Verifikasi rule memakai Openllet lewat
`backend/src/test/java/ac/id/uns/kbr/SwrlKalkulasiTest.java`.

Ringkasan lengkap, nilai acuan, batasan, dan checklist review ada di
[`docs/SWRL.md`](docs/SWRL.md).

## Prasyarat

Python 3.12 dan uv untuk pipeline build, Java 21 dan Maven untuk backend,
serta Docker untuk menjalankan full stack.

## Instalasi

```bash
uv sync
```

`uv sync` menyiapkan `.venv` sesuai `uv.lock` (termasuk grup dev: `pytest`, `jupyterlab`).

## Menjalankan

```bash
uv run python scripts/validate_extraction.py   # validasi record JSON
uv run python scripts/compile_extraction.py    # record JSON -> CSV kanonik
uv run python scripts/build_ontology.py        # CSV -> RDF/XML
uv run python scripts/build_swrl.py            # tabel -> rule SWRL kalkulasi
uv run python scripts/check_expressivity.py    # cek DL expressivity SROIQ(D)
uv run python scripts/check_ontology.py        # HermiT + uji kasus (pakai --tanpa-swrl)
uv run python scripts/build_catalog.py         # katalog + top-level Protege
duckdb < data/queries.sql                      # audit CSV
uv run jupyter lab                             # notebook eksplorasi
```

Backend Java:

```bash
cd backend
KB_ONTOLOGY_DIR=../ontology KB_DATA_DIR=../data mvn spring-boot:run
```

Atau full stack:

```bash
docker compose up --build
```

## Buka di Protege

1. Jalankan sekali:

   ```bash
   uv run python scripts/build_ontology.py
   uv run python scripts/build_catalog.py
   ```

2. Buka **Protege** (5.5+), lalu **File > Open** dan pilih
   `ontology/ontology.rdf`.
3. Import diselesaikan otomatis lewat `ontology/catalog-v001.xml`
   (pastikan kedua berkas tetap di folder `ontology/`).
4. Jalankan **Reasoner > HermiT > Start reasoner**.
5. Lihat hasil di tab **Entities** / **Individuals**, atau tanyakan di
   tab **DL Query**, mis.:
   - `MemenuhiSyaratPesangon` (centang *Instances*)
   - `PekerjaPKWT` atau `Pekerja and (masaKerjaBulan some xsd:integer[>= 12])`

Catatan: tab **SPARQL** bawaan Protege kadang gagal karena bundle Guava.
Untuk SPARQL, pakai `rdflib` atau backend Java.

## Kosakata Eksternal

Ontology memakai **alignment** ke kosakata standar (bukan import penuh), agar
reasoning tetap offline. Deklarasi stub ada di `ontology/core/external.rdf`;
tidak ada `owl:imports` eksternal. Semua IRI di bawah sudah diverifikasi pada
**2026-11-09** terhadap dokumen resminya.

| Kosakata | Namespace | Sumber resmi | Term yang dipakai |
| --- | --- | --- | --- |
| FOAF | `http://xmlns.com/foaf/0.1/` | https://xmlns.com/foaf/spec/ | `foaf:Agent`, `foaf:Person`, `foaf:Organization` |
| ELI | `http://data.europa.eu/eli/ontology#` | https://op.europa.eu/en/web/eu-vocabularies/eli | `eli:LegalResource`, `eli:amends`, `eli:amended_by` |
| Dublin Core Terms | `http://purl.org/dc/terms/` | https://www.dublincore.org/specifications/dublin-core/dcmi-terms/ | `dct:identifier`, `dct:source` |

Pemetaan:

| Kosakata | Pemetaan |
| --- | --- |
| FOAF | `ktn:SubjekHukum ⊑ foaf:Agent`; `ktn:Pekerja`, `ktn:AhliWaris ⊑ foaf:Person`; `ktn:PerusahaanAlihDaya ⊑ foaf:Organization` |
| ELI | `reg:Peraturan ⊑ eli:LegalResource`; `reg:mengubah ⊑ eli:amends`; `reg:diubahOleh ⊑ eli:amended_by` |
| Dublin Core | `reg:nomor ⊑ dct:identifier`; `reg:sumberUtama ⊑ dct:source` |

`reg:status`, `reg:jenis`, dan `reg:tahun` sengaja tidak dialignment ke ELI
karena semantics/range-nya tidak identik (`eli:in_force`, `eli:type_document`,
`eli:date_document`).

Verifikasi ulang:

```bash
uv run python scripts/check_external_vocab.py --online
```

## Sumber Data

PDF dari JDIH BPK (`peraturan.bpk.go.id`). Daftar dan URL di
`docs/sources.yaml`; checksum di `docs/downloads.lock.json`; teks hasil
ekstraksi di `docs/markdown/`.

## Jenis Dokumen

KB memetakan peraturan ke jenis dokumen yang dapat disusun darinya
(`reg:menghasilkanDokumen`). Katalog lengkap ada di `data/dokumen.csv` dan
`data/regulasi_dokumen.csv`.

Mode Asistensi Dokumen hanya menampilkan kategori yang punya template otomatis.
Daftar kategori diturunkan dari `GET /dokumen/templates`, bukan daftar terpisah:

1. Peraturan Perusahaan
2. Perjanjian Kerja Waktu Tertentu (PKWT)
3. Perjanjian Kerja Waktu Tidak Tertentu (PKWTT)
4. Pengupahan: Penetapan Upah dan Penyesuaian Upah
5. Surat Cuti: Permohonan dan Persetujuan
6. Surat PHK: Pemberitahuan dan Keputusan

Totalnya enam kategori dan sembilan template otomatis. Preset lain tetap tersimpan
di KB dan tersedia lewat retrieval API, tetapi tidak ditawarkan sebagai alur
asistensi dokumen.

Setiap norma dan parameter memiliki anotasi `ktn:tautanSumber` (halaman resmi
peraturan). Bila tersedia URL PDF langsung, ditambahkan `ktn:tautanUnduh` dan
`reg:tautanUnduh`.

## Metadata

RDF/XML memuat metadata bermakna (`ktn:pasal`, `dct:source`,
`ktn:tautanSumber`). Arti `confidence` dan `dasar_keyakinan` ada di
`data/skema_confidence.md`.

## Lisensi

Lihat `LICENSE`.
