# API Dokumen

Dokumen ini menjelaskan backend penyusunan dokumen schema v1. Cakupan: tujuh template, endpoint metadata, validasi input, inferensi, resolusi referensi, dan rendering draf. Draf bukan nasihat hukum.

## Template yang didukung

| Kode | Preset ontology | Inferensi |
|---|---|---|
| `peraturan_perusahaan` | `DokumenPeraturanPerusahaan` | Tidak |
| `pkwt` | `DokumenPKWT` | Tidak |
| `pkwtt` | `DokumenPKWTT` | Tidak |
| `permohonan_cuti` | `DokumenSuratCuti` | Ya, per cabang cuti |
| `persetujuan_cuti` | `DokumenSuratCuti` | Ya, per cabang cuti |
| `pemberitahuan_phk` | `DokumenSuratPHK` | Ya, PHK |
| `keputusan_phk` | `DokumenSuratPHK` | Ya, PHK |

Sepuluh preset di `GET /ketentuan/dokumen` tetap tersedia untuk rujukan pasal. Hanya tujuh kode di atas yang punya template draf.

## Endpoint

### `GET /dokumen/templates`

Mengembalikan daftar template ringkas.

```json
[
  {
    "kode": "keputusan_phk",
    "preset": "DokumenSuratPHK",
    "judul": "Surat Keputusan Pemutusan Hubungan Kerja",
    "status": "draft_pending_expert_review",
    "butuhInferensi": true,
    "jumlahField": 19,
    "jumlahBagian": 14
  }
]
```

### `GET /dokumen/templates/{kode}`

Mengembalikan metadata untuk membangun form: field, tipe, kewajiban, batas nilai, pilihan, kondisi bagian, dan jalur inferensi.

Field penting:

- `fields[].nama`, `label`, `tipe`, `wajib`, `wajibSaat`, `harusSama`, `minimum`, `maximum`, `minimumEksklusif`, `pilihan`, `format`.
- `fields[].pilihan` untuk `alasan_phk` diisi dari individu `AlasanPHK` yang punya `pengaliUP` dan `pengaliUPMK`. Ini bukan seluruh kelas `AlasanPHK`.
- `bagian[]` memuat `id`, `judul`, `tipe`, `kondisi`, `referensi`, `statusReview`.
- `reasoning` memuat `strategi`, `topik`, `pemilih`, `pemetaanInput`, `kontrakDiizinkan`, dan `cabang`.

Kode tidak dikenal menghasilkan `422` dengan `detail` berupa pesan.

### `POST /dokumen`

Request:

```json
{
  "sesi": "d1",
  "dokumen": "keputusan_phk",
  "fakta": {
    "nama_perusahaan": "PT Contoh",
    "alamat_perusahaan": "Jl. Contoh",
    "nama_penandatangan": "Budi",
    "jabatan_penandatangan": "Direktur",
    "nama_pekerja": "Ani",
    "jabatan_pekerja": "Staf",
    "alamat_pekerja": "Jl. Pekerja",
    "nomor_surat": "001/PHK/2026",
    "tempat": "Surakarta",
    "tanggal_surat": "2026-12-01",
    "masa_kerja_bulan": 120,
    "upah_bulanan": 5000000,
    "bentuk_hubungan_kerja": "PKWTT",
    "alasan_phk": "EfisiensiRugi",
    "tanggal_efektif": "2026-12-31",
    "tanggal_pemberitahuan": "2026-12-01",
    "uraian_dasar_final": "Perundingan bipartit selesai",
    "prosedur_terkonfirmasi": true
  }
}
```

`fakta` adalah allowlist field template. Kunci di luar daftar field ditolak. Kunci yang merupakan nilai turunan, misalnya `nominal_total` atau `total_bulan`, juga ditolak dengan pesan bahwa nilai dihitung server.

`topik` masih diterima untuk kompatibilitas klien lama, tetapi tidak dipakai untuk menyaring bagian pada schema v1. Bagian dirender berdasarkan kondisinya masing-masing.

Response mempertahankan field lama dan menambah field baru:

| Field | Isi |
|---|---|
| `mode` | Selalu `dokumen` |
| `dokumen` | Kode template |
| `judul` | Judul template |
| `wajib`, `opsional` | Bagian yang dirender, dipisah berdasarkan ada tidaknya kondisi |
| `template` | Draf Markdown lengkap |
| `pasal` | Pasal unik dari referensi dan hasil inferensi |
| `catatan` | `Draf, bukan nasihat hukum.` |
| `preset`, `status` | Preset ontology dan status template |
| `lengkap` | `true` bila draf berhasil disusun |
| `bagian` | Bagian terrender: `id`, `judul`, `tipe`, `teks`, `referensi` |
| `nilai` | Nilai input dan nilai turunan yang dipakai |
| `referensi` | Referensi yang diresolusi: `iri`, `pasal`, `tautan`, `topik`, `ditemukan` |
| `peringatan` | Peringatan yang tidak menghentikan draf |
| `inferensi` | Hasil inferensi mentah: `topik`, `hak`, `rincian`, `nominal`, `pasal` |

Contoh potongan response PHK:

```json
{
  "nilai": {
    "bulan_up": 4.5,
    "bulan_upmk": 4,
    "total_bulan": 8.5,
    "nominal_total": 42500000.0,
    "nominal_up": 22500000.0,
    "nominal_upmk": 20000000
  },
  "inferensi": {
    "topik": "PHK",
    "hak": ["Pesangon", "UPMK", "UPH"],
    "pasal": ["PP 35/2021 Pasal 43 ayat (1)"]
  }
}
```

## Validasi

Validasi berjalan sebelum inferensi.

- Tipe field: `text`, `textarea`, `date`, `time`, `integer`, `decimal`, `select`, `boolean`.
- Tanggal memakai `YYYY-MM-DD`; jam memakai `HH:mm`.
- Angka boleh dikirim sebagai number JSON atau string numerik. Boolean boleh dikirim sebagai boolean atau string `true`/`false`.
- `integer` harus bilangan bulat.
- `required` dan `required_when` ditegakkan.
- `minimum`, `maximum`, `exclusive_minimum` ditegakkan.
- `must_equal` ditegakkan. Contoh: `persetujuan_terkonfirmasi` dan `prosedur_terkonfirmasi` harus `true`.
- Field dengan `options_source: ontology:AlasanPHK` divalidasi terhadap individu alasan yang didukung calculation provider.
- Error dikembalikan sebagai `422` dengan `detail` berupa daftar `ValidationError`.

Pemeriksaan lintas field yang aktif:

| Nama | Perilaku |
|---|---|
| `supported_pkwtt_case_only` | PHK hanya untuk `PKWTT`; `PKWT` ditolak |
| `reason_supported_by_calculation_provider` | Alasan PHK harus punya pengali UP dan UPMK |
| `require_consistent_inference_outputs` | `pesangon_bulan + upmk_bulan = total_bulan` dan `total_bulan x upah = nominal` |
| `date_order` | Tanggal selesai cuti tidak sebelum tanggal mulai |
| `return_date_after_leave` | Tanggal kembali setelah tanggal selesai cuti |
| `contract_date_and_time_order` | Tanggal mulai kerja tidak sebelum tanggal perjanjian; jam selesai setelah jam mulai |
| `pkwt_end_after_start` | Tanggal akhir kontrak setelah tanggal mulai |
| `prior_notice_date_order` | Tanggal pemberitahuan tidak setelah tanggal efektif |
| `annual_balance_only_for_annual_leave` | Saldo cuti tahunan hanya untuk cuti tahunan |
| `integer_days_when_day_unit` | Durasi cuti dalam hari harus bilangan bulat |
| `check_requested_duration_against_supported_entitlement` | Saldo tidak cukup menjadi error; melebihi hak menjadi peringatan |
| `kia_special_condition_confirmation` | Durasi KIA lebih dari 3 bulan membutuhkan konfirmasi kondisi khusus |
| `approval_confirmation_required` | Persetujuan cuti harus dikonfirmasi |
| `insufficient_balance_blocks_approved_draft` | Saldo negatif menjadi error |
| `review_*` | Ditampilkan sebagai peringatan review manual, bukan error |

## Inferensi

- `PHK`: input dipetakan ke `masaKerjaBulan`, `upahBulanan`, `bentukHubunganKerja`, `alasanPHK`. Nilai bulan dan nominal diambil dari `InferenceService.inferStruktur`.
- `Cuti`: strategi `select_by_field` memilih cabang dari `jenis_cuti`. `masaKerjaBulan` dipakai untuk semua cabang Cuti. Cabang `haid` dan `keguguran` menambah `peristiwa` dan `perempuan`.
- `KIA`: cabang `melahirkan` memakai `cutiMelahirkanBulan` dari `durasi_cuti`, `upahBulanan` dari `upah_bulanan_kia`, dan `sedangCutiMelahirkan=true`.
- Template kontrak dan peraturan perusahaan tidak memanggil inferensi.

Nilai yang berasal dari inferensi tidak pernah diterima dari `fakta`. Aritmetika tampilan memakai bulan dan upah yang sudah dikonfirmasi, dengan `BigDecimal`.

Hak yang ditampilkan pada bagian cuti dibatasi ke hak cabang yang dipilih, misalnya `CutiTahunan` untuk cuti tahunan atau `CutiMelahirkan` untuk cuti melahirkan. Hasil inferensi mentah tetap tersedia di `inferensi.hak`.

Bila hak cabang tidak ditemukan, peringatan menyatakan bahwa hasil KB tidak memuat hak tersebut dan bahwa absennya bukan bukti ketidaklayakan. Untuk `persetujuan_cuti`, persetujuan administratif berasal dari konfirmasi pengguna dan tidak digantikan oleh hasil KB. Untuk `permohonan_cuti`, draf tetap berupa permohonan, bukan persetujuan.

## Referensi

- Semua `references` template memakai awalan `ktn:` dan diresolusi ke entitas di ontology.
- `pasal` diambil dari anotasi `ktn:pasal`.
- Nama regulasi diambil dari `dct:source` entitas yang sama. Tidak ada pencocokan teks pasal global karena nomor pasal tidak unik antar peraturan.
- Bila regulasi tidak dapat dipastikan, teks pasal asli dipertahankan dan backend menambahkan peringatan bahwa sumber regulasi tidak dapat dipastikan.
- Referensi yang tidak ditemukan ditandai `ditemukan=false` dan ditambahkan ke `peringatan`. Tidak ada referensi karangan.
- `references_by_branch` pada bagian template memilih rujukan sesuai `jenis_cuti`, misalnya rujukan upah menikah tidak dipakai untuk cuti tahunan.
- `source_citations` pada template adalah metadata review, bukan dasar runtime.

## Perbedaan dari WP-01B

- Template dipakai sebagai sumber kontrak. Isi normatif tidak diubah.
- `validation` yang berupa `review_*` tidak memblokir draf; hanya menjadi peringatan.
- `source_citations` dan `review_status` tidak ditampilkan sebagai rujukan runtime.
- `persetujuan_cuti` tetap dapat dibuat bila hak KB belum terpenuhi selama konfirmasi persetujuan diberikan, dengan peringatan. Ini keputusan administratif, bukan klaim otomatis.
- `Pemberitahuan PHK` memakai jalur inferensi yang sama dengan `Keputusan PHK`, tetapi tidak mewajibkan `prosedur_terkonfirmasi`.
- Ada jalur kompatibilitas untuk klien peraturan perusahaan lama. Bila request `peraturan_perusahaan` hanya memuat `nama_perusahaan`, `nomor_peraturan`, dan `tanggal_berlaku`, backend memakai template lama dan mengembalikan `status=legacy`. Request dengan field schema v1 lengkap memakai template baru. Jalur ini dapat dihapus setelah frontend diperbarui.
- Ekspor DOCX/PDF belum diimplementasikan.
- Frontend belum diubah pada batch ini.

## Integrasi frontend

1. Panggil `GET /dokumen/templates` untuk daftar varian.
2. Panggil `GET /dokumen/templates/{kode}` untuk membangun form dari `fields`.
3. Kirim `POST /dokumen` dengan `dokumen` berisi kode template dan `fakta` hanya berisi field.
4. Tampilkan `template` sebagai draf, `bagian` untuk preview per bagian, `nilai` untuk nilai turunan, `referensi` untuk rujukan, dan `peringatan` untuk hal yang perlu dicek.
5. Jangan mengizinkan pengguna mengedit field yang ada di `nilai` sebagai input. Nilai turunan hanya ditampilkan.
6. Untuk dokumen non-templated, tetap gunakan alur rujukan pasal dan editor yang sudah ada.

## Batasan dan backlog

- Belum ada ekspor DOCX/PDF.
- Belum ada penyimpanan dokumen di server.
- Belum ada autentikasi.
- `PKWT` sebagai dasar PHK sengaja ditolak sampai alur validasinya disiapkan.
- `persetujuan_cuti` belum memblokir persetujuan saat hak KB tidak terpenuhi; hanya memberi peringatan.
- Beberapa hak inferensi untuk cuti masih memuat hak di luar cabang, misalnya `JaminanSosial`. Bagian dokumen sudah difilter ke hak cabang, tetapi `inferensi.hak` tetap menampilkan hasil mentah. Ini perlu dibahas dengan pemilik ontology.
- Jumlah dan isi referensi mengikuti anotasi KB. Klaim hukum belum divalidasi ahli.

## Perintah tes

```bash
cd backend
mvn test
```

Mode SWRL untuk dokumen PHK:

```bash
env KB_CALC_MODE=swrl mvn test -Dtest=DokumenSwrlModeTest
```

Tes dokumen terarah:

```bash
mvn test -Dtest=DokumenControllerTest,DokumenSwrlModeTest
```

## Status verifikasi

Pada 12 Desember 2026:

- `mvn test`: 150 tes, 0 gagal, 0 error, 0 skip.
- `DokumenControllerTest`: 15 tes, termasuk tujuh template, jalur legacy peraturan perusahaan, PHK golden case, cuti eligible dan belum eligible, override nilai turunan, referensi KB, peringatan persetujuan administratif, fallback pasal ambigu, dan pemilihan rujukan per cabang cuti.
- `DokumenSwrlModeTest`: 1 tes PHK golden case dengan `kb.calculation.mode=swrl`, nilai `4.5 + 4 = 8.5` bulan dan `Rp 42.500.000`.
- Uji manual `POST /dokumen` untuk `keputusan_phk`, `pemberitahuan_phk`, `permohonan_cuti`, `persetujuan_cuti`, `pkwt`, dan `pkwtt` menghasilkan draf tanpa placeholder kurawal.
- Uji manual mode SWRL pada port terpisah menghasilkan nilai PHK yang sama.
