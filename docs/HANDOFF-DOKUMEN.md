# Handoff Backend — Dokumen Template

Status: **frontend sudah jalan dengan mock; backend menyusul.**
Kontrak v2 — hanya 4 template. Peraturan Perusahaan, Slip Upah, dan 4 dokumen
lain (Alih Daya, Lembur, RPTKA, Jamsos) belum masuk fase ini.

| Jenis | Kode template | Varian |
|---|---|---|
| Surat PHK | `surat_phk_pemberitahuan`, `surat_phk_keputusan` | 2 |
| Surat Cuti | `surat_cuti_permohonan`, `surat_cuti_persetujuan` | 2 |
| PKWT | `perjanjian_pkwt` | 1 |
| PKWTT | `perjanjian_pkwtt` | 1 |

Prinsip:

- Rujukan hukum dari KB (nama individu ontologi), bukan teks pasal hardcode.
- Angka hak dari `/infer` (SWRL).
- Teks surat ada di YAML backend; frontend hanya merender `fields` + `template`.
- Frontend memetakan `DokumenPreset.id` → `grup`.

---

## 1. API

### 1.1 `GET /dokumen/jenis` (baru)

Frontend butuh definisi form sebelum user mengisi apa pun.

```json
[
  {
    "kode": "surat_phk_pemberitahuan",
    "grup": "DokumenSuratPHK",
    "varian": "pemberitahuan",
    "judul": "Surat Pemberitahuan PHK",
    "fields": [
      {
        "key": "nama_perusahaan",
        "label": "Nama perusahaan",
        "tipe": "text",
        "wajib": true,
        "pilihan": [],
        "placeholder": "",
        "bantuan": ""
      }
    ]
  },
  {
    "kode": "surat_cuti_persetujuan",
    "grup": "DokumenSuratCuti",
    "varian": "persetujuan",
    "judul": "Surat Persetujuan Cuti",
    "fields": []
  }
]
```

Aturan:

- `grup` = id dari `GET /ketentuan/dokumen`.
- `varian` null bila hanya satu bentuk (PKWT/PKWTT).
- `fields` sama persis dengan `POST /dokumen`.
- Tidak memanggil SWRL, tidak memvalidasi fakta.

### 1.2 `POST /dokumen`

Request:

```json
{
  "sesi": "d1",
  "dokumen": "surat_phk_pemberitahuan",
  "topik": [],
  "fakta": {
    "nama_perusahaan": "PT Maju Jaya",
    "alamat_perusahaan": "Jl. Slamet Riyadi 1, Surakarta",
    "telepon_perusahaan": "0271-123456",
    "nomor_surat": "12/PHK/XI/2026",
    "tempat": "Surakarta",
    "tanggal_surat": "2026-11-10",
    "nama_pekerja": "Budi Santoso",
    "jabatan_pekerja": "Operator Produksi",
    "alamat_pekerja": "Jl. Melati 2, Surakarta",
    "masa_kerja_bulan": 120,
    "upah_bulanan": 5000000,
    "alasan_phk": "EfisiensiRugi",
    "tanggal_efektif": "2026-12-01",
    "nama_penandatangan": "Siti Aminah",
    "jabatan_penandatangan": "HRD Manager"
  }
}
```

Response:

```json
{
  "mode": "dokumen",
  "dokumen": "surat_phk_pemberitahuan",
  "judul": "Surat Pemberitahuan PHK",
  "wajib": [],
  "opsional": [],
  "template": "PT Maju Jaya\n...\nLAMPIRAN — DASAR HUKUM\n1. Pasal 43 ayat (1) ...",
  "pasal": ["Pasal 37 ayat (3)", "Pasal 43 ayat (1)"],
  "catatan": "Draf, bukan nasihat hukum.",
  "fields": [],
  "lampiran": [
    {
      "pasal": "Pasal 43 ayat (1)",
      "judul": "Peraturan Pemerintah Nomor 35 Tahun 2021",
      "tautan": "https://peraturan.bpk.go.id/Details/161904/pp-no-35-tahun-2021"
    }
  ]
}
```

- `template` = teks final yang sudah dirender, termasuk lampiran halaman 2.
- Error: `422` + `{"detail": "..."}`.

---

## 2. Blok `hitung` generik

```yaml
hitung:
  topik: PKWT
  fakta:                 # key /infer <- key form
    masaKerjaBulan: masa_kerja_bulan
    upahBulanan: upah_total
  hasil:                 # placeholder <- hasil /infer
    kompensasi_bulan: kompensasi_bulan
    nominal_kompensasi: nominal
```

`hasil` boleh memetakan ke `rincian` atau `nominal`.

Nilai turunan non-SWRL:

```text
hari                = nama hari dari tanggal_perjanjian
upah_total          = upah_pokok + tunjangan_tetap + tunjangan_tidak_tetap
masa_kerja          = "10 tahun (120 bulan)" / "6 bulan"
tanggal_selesai     = tanggal_mulai + lama_cuti − 1 (inklusif)
tanggal_masuk       = tanggal_selesai + 1 hari
perihal             = otomatis per varian
lampiran            = "1 (satu) berkas"
```

Format: tanggal `YYYY-MM-DD` → `1 November 2026`; rupiah `5000000` →
`5.000.000`; desimal `4,5`.

---

## 3. Field bersama

| key | tipe | wajib |
|---|---|---|
| `nama_perusahaan` | text | ya |
| `alamat_perusahaan` | textarea | ya |
| `telepon_perusahaan` | text | tidak |
| `nomor_surat` / `nomor_perjanjian` | text | ya |
| `tempat` | text | ya |
| `tanggal_surat` | date | ya |
| `nama_penandatangan` | text | ya |
| `jabatan_penandatangan` | text | ya |

Format alamat perusahaan:
`Jalan, RT/RW, Kecamatan, Kabupaten/Kota, Provinsi, Kode Pos`.

---

## 4. Surat PHK

Kode: `surat_phk_pemberitahuan`, `surat_phk_keputusan`.

Field tambahan:

| key | tipe | wajib |
|---|---|---|
| `nama_pekerja`, `jabatan_pekerja` | text | ya |
| `alamat_pekerja` | textarea | ya |
| `masa_kerja_bulan` | number | ya |
| `upah_bulanan` | number | ya |
| `alasan_phk` | select | ya |
| `tanggal_efektif` | date | ya |

Khusus keputusan: `tanggal_pemberitahuan` (date), `nomor_pemberitahuan`
(text), `status_penolakan` (select: `tidak_ada_penolakan` |
`bipartit_selesai` | `putusan_phi`), `nomor_kesepakatan`/`tanggal_kesepakatan`,
`nomor_putusan`/`tanggal_putusan`.

Hitung:

```yaml
hitung:
  topik: PHK
  fakta:
    masaKerjaBulan: masa_kerja_bulan
    upahBulanan: upah_bulanan
    alasanPHK: alasan_phk
  hasil:
    bulan_up: pesangon_bulan
    bulan_upmk: upmk_bulan
    total_bulan: total_bulan
```

`nominal_up = round(bulan_up × upah)`, `nominal_upmk = round(bulan_upmk ×
upah)`, `nominal_total = nominal_up + nominal_upmk`.

Rujukan:

```yaml
rujukan:
  pasal_uph: LingkupUPH
  pasal_penolakan: PenolakanPHK
  pasal_pelaporan: PelaporanPHK
  pasal_bipartit: PenyelesaianPerselisihanPHK
dasar_hukum:
  umum: [PemberitahuanPHK, HakAtasPesangonUPMKUPH, LingkupUPH]
  alasan: true
```

Validasi: tanggal efektif ≥ tanggal surat; upah > 0; `bipartit_selesai`
wajib nomor+tanggal; `putusan_phi` wajib nomor+tanggal.

Prosa final ada di `frontend/src/lib/dokumenTemplate.ts` (sementara) — pindahkan
ke `surat-phk-*.yml`.

---

## 5. Surat Cuti

Kode: `surat_cuti_permohonan`, `surat_cuti_persetujuan`.

Field:

| key | tipe | wajib |
|---|---|---|
| `nama_pemohon`, `nik`, `jabatan_pemohon` | text | ya |
| `jenis_cuti` | select | ya |
| `lama_cuti` | number | ya |
| `tanggal_mulai` | date | ya |
| `masa_kerja_bulan` | number | ya |

Permohonan menambah: `tempat`, `tanggal_surat`, `jabatan_penyetuju`,
`nama_perusahaan`.

Persetujuan menambah: kop perusahaan, `nomor_surat`, `nama_pemberi_izin`,
`jabatan_pemberi_izin`, `tempat`, `tanggal_surat`.

`jenis_cuti`: `tahunan` | `haid` | `menikah` | `keluarga` | `kematian` |
`melahirkan` | `keguguran`.

Otomatis: `alasan_cuti` (label), `satuan` (`bulan` hanya melahirkan),
`tanggal_selesai`, `tanggal_masuk_kembali`, `perihal`.

SWRL hanya validasi:

```yaml
validasi:
  topik: Cuti
  fakta:
    masaKerjaBulan: masa_kerja_bulan
    peristiwa: peristiwa_cuti
```

Batas: tahunan 12 hari (masa kerja ≥12 bulan), haid 2, menikah 3, keluarga 2,
kematian 1, keguguran sesuai `hari_dibayar`, melahirkan 3–6 bulan.

Rujukan: `CutiTahunan12HariUu62023`, `CutiHaid`, `UpahCutiMenikah`,
`UpahCutiKeluarga2Hari`, `UpahCutiKematianSerumah`, `CutiKeguguran`,
`KetentuanCutiMelahirkan`, `KetentuanUpahCutiMelahirkan`.

---

## 6. PKWT

Kode: `perjanjian_pkwt`.

Field: `nik`, `tempat_lahir`/`tanggal_lahir` (opsional), `jenis_pekerjaan`,
`lokasi_kerja`, `tanggal_mulai`, `tanggal_selesai`, `upah_pokok`,
`tunjangan_tetap`, `tunjangan_tidak_tetap`, `tanggal_pembayaran_upah`,
`jam_mulai`, `jam_selesai`, `nama_pejabat`, `jabatan_pejabat`.

Hitung:

```yaml
hitung:
  topik: PKWT
  fakta:
    masaKerjaBulan: masa_kerja_bulan
    upahBulanan: upah_total
  hasil:
    kompensasi_bulan: kompensasi_bulan
    nominal_kompensasi: nominal
```

`masa_kerja_bulan` dari selisih tanggal (bulan penuh).

Validasi: selesai > mulai; total ≤ 60 bulan; upah pokok ≥ 75% × (pokok +
tunjangan tetap); tanggal pembayaran 1–31.

Rujukan: `DasarPKWT`, `FormalitasPKWT`, `BatasJangkaWaktuPKWT`,
`LaranganPKWTPekerjaanTetap`, `KetentuanPencatatanPKWT`,
`KetentuanUangKompensasiPKWT`, `BesaranUangKompensasiPKWT`.

---

## 7. PKWTT

Kode: `perjanjian_pkwtt`.

Field: `nik`, `tempat_lahir`/`tanggal_lahir` (opsional), `lokasi_kerja`,
`tanggal_mulai`, `jabatan_pekerja`, `unit_kerja`, `uraian_pekerjaan`,
`masa_percobaan_bulan` (0–3), upah (3 komponen), `tanggal_pembayaran_upah`,
`jam_mulai`, `jam_selesai`, `usia_pensiun`, `nama_pejabat`,
`jabatan_pejabat`.

Hitung: — (tidak ada angka pesangon di perjanjian).

Validasi: masa percobaan ≤ 3; upah pokok ≥ 75%; tanggal pembayaran 1–31;
jam selesai > mulai.

Rujukan: `DasarPKWT`, `FormalitasPKWT`, `MasaPercobaanPKWTT`,
`AlasanPerjanjianKerjaBerakhir`.

---

## 8. Lampiran halaman 2

Setiap `template` diakhiri:

```text
LAMPIRAN — DASAR HUKUM
1. Pasal ... — <regulasi> — <tautan>
2. ...
```

Sumber: `dasar_hukum.umum` + `{pasal_rujukan}` (PHK) atau daftar per varian.
Urut, deduplikasi berdasarkan pasal.

---

## 9. Perilaku frontend (sudah jalan)

- Halaman pilih: kartu dengan tab **Rangkuman** / **Template** (muncul saat
  hover; selalu tampil di layar sentuh).
- Template: field kiri, pratinjau kanan; angka SWRL diperbarui dengan debounce
  ±650 ms.
- Tombol: **Simpan**, **Salin** (Markdown), **Unduh PDF** (dialog cetak, A4,
  halaman 2 dimulai baru).
- Riwayat menyimpan `fakta`, `suratTeks`, `alur`, `kodeVarian`.
- Mock: `frontend/src/lib/dokumenTemplate.ts`; dihapus setelah backend siap.

---

## 10. Checklist backend

- [ ] `GET /dokumen/jenis`
- [ ] `hitung` generik
- [ ] 6 YAML (2 PHK, 2 Cuti, PKWT, PKWTT)
- [ ] Resolusi rujukan dari ontologi
- [ ] Format tanggal/rupiah/desimal
- [ ] Validasi per dokumen
- [ ] Lampiran halaman 2
- [ ] `peraturan_perusahaan` tidak berubah
- [ ] Test satu kasus per varian

---

## 11. Test minimum

| Dokumen | Kasus | Harapan |
|---|---|---|
| PHK | 120 bln, Rp5 jt, `EfisiensiRugi` | Rp42.500.000 |
| PHK keputusan | `bipartit_selesai` tanpa nomor | 422 |
| Cuti | tahunan, 12 bln kerja | 12 hari |
| Cuti | haid | 2 hari |
| Cuti | melahirkan 3 bln, Rp5 jt | valid |
| PKWT | 24 bln, Rp5 jt | kompensasi 2 bln → Rp10.000.000 |
| PKWT | 61 bln | 422 |
| PKWTT | masa percobaan 4 bln | 422 |
| PP | tetap | 200 |

---

## 12. Di luar cakupan

Peraturan Perusahaan (tetap editor klausul), Slip Upah, Alih Daya, Lembur,
RPTKA, Pendaftaran Jamsos — hanya Rangkuman.
