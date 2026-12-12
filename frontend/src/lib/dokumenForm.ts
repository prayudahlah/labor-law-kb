import type { DokumenFieldInfo, DokumenTemplateDetail } from '../types/api';
import { labelPilihan as labelPilihanDasar } from './dokumen';

function sama(kiri: unknown, kanan: unknown): boolean {
  if (typeof kiri === 'boolean' || typeof kanan === 'boolean') {
    return String(kiri).toLowerCase() === String(kanan).toLowerCase();
  }
  return String(kiri ?? '') === String(kanan ?? '');
}

/** Evaluator kondisi kecil untuk `wajibSaat`; bukan expression engine. */
export function kondisiAktif(
  kondisi: Record<string, unknown> | null | undefined,
  fakta: Record<string, unknown>,
): boolean {
  if (!kondisi || Object.keys(kondisi).length === 0) return false;
  const field = kondisi.field;
  if (typeof field !== 'string') return false;
  const nilai = fakta[field];
  if ('equals' in kondisi) return sama(nilai, kondisi.equals);
  if (Array.isArray(kondisi.in)) return kondisi.in.some((item) => sama(nilai, item));
  return false;
}

export function wajibAktif(
  field: DokumenFieldInfo,
  fakta: Record<string, unknown>,
): boolean {
  return field.wajib || kondisiAktif(field.wajibSaat, fakta);
}

/**
 * Field dengan `wajibSaat` hanya ditampilkan saat kondisinya aktif. Field
 * tanpa kondisi selalu ditampilkan. Nilai yang tersembunyi tetap disimpan di
 * state form, tetapi tidak ikut dikirim.
 */
export function tampilField(
  field: DokumenFieldInfo,
  fakta: Record<string, unknown>,
): boolean {
  const syarat = field.tampilSaat && Object.keys(field.tampilSaat).length > 0
    ? field.tampilSaat
    : field.wajibSaat;
  const kondisional = syarat && Object.keys(syarat).length > 0;
  return !kondisional || kondisiAktif(syarat, fakta);
}

/** Konversi nilai form ke tipe yang diminta metadata backend. */
export function faktaTerpilih(
  detail: DokumenTemplateDetail,
  fakta: Record<string, unknown>,
): Record<string, unknown> {
  const hasil: Record<string, unknown> = {};
  for (const field of detail.fields) {
    if (!tampilField(field, fakta)) continue;
    const mentah = fakta[field.nama];
    if (mentah === undefined || mentah === null) continue;
    if (typeof mentah === 'string' && mentah.trim() === '') continue;

    if (field.tipe === 'boolean') {
      hasil[field.nama] = mentah === true || mentah === 'true';
      continue;
    }
    if (field.tipe === 'integer') {
      const angka = Number(mentah);
      // Jangan memotong pecahan. Backend yang menolak dengan pesan validasi.
      if (Number.isFinite(angka)) hasil[field.nama] = angka;
      continue;
    }
    if (field.tipe === 'decimal') {
      const angka = Number(String(mentah).replace(',', '.'));
      if (Number.isFinite(angka)) hasil[field.nama] = angka;
      continue;
    }
    hasil[field.nama] = String(mentah);
  }
  return hasil;
}

/** Kunci stabil untuk membandingkan fakta efektif, bukan nilai mentah form. */
export function kunciFakta(fakta: Record<string, unknown>): string {
  return JSON.stringify(
    Object.entries(fakta).sort(([a], [b]) => a.localeCompare(b)),
  );
}

export interface GrupField {
  id: string;
  judul: string;
  deskripsi?: string;
}

const GRUP: Record<string, GrupField> = {
  company: {
    id: 'company',
    judul: 'Data perusahaan',
    deskripsi: 'Identitas perusahaan dan penandatangan.',
  },
  worker: {
    id: 'worker',
    judul: 'Data pekerja',
    deskripsi: 'Identitas pekerja yang disebut dalam dokumen.',
  },
  document: {
    id: 'document',
    judul: 'Nomor dan tanggal',
    deskripsi: 'Metadata administratif dokumen.',
  },
  employment: {
    id: 'employment',
    judul: 'Hubungan kerja',
    deskripsi: 'Masa kerja, upah, dan ketentuan kerja.',
  },
  leave: {
    id: 'leave',
    judul: 'Rincian cuti',
    deskripsi: 'Jenis, tanggal, durasi, dan saldo cuti.',
  },
  policy: {
    id: 'policy',
    judul: 'Ketentuan perusahaan',
    deskripsi: 'Kebijakan kerja, hari libur, dan tata tertib.',
  },
  confirmation: {
    id: 'confirmation',
    judul: 'Konfirmasi',
    deskripsi: 'Centang hanya jika faktanya benar. Sistem tidak memverifikasi bukti.',
  },
  other: {
    id: 'other',
    judul: 'Keterangan tambahan',
    deskripsi: 'Field pendukung lainnya.',
  },
};

const URUTAN = ['company', 'worker', 'document', 'employment', 'leave', 'policy', 'confirmation', 'other'];

export function grupField(field: DokumenFieldInfo): GrupField {
  const nama = field.nama;
  if (
    ['nama_perusahaan', 'alamat_perusahaan', 'kontak_perusahaan', 'nama_penandatangan', 'jabatan_penandatangan'].includes(nama)
  ) return GRUP.company;
  if (['nama_pekerja', 'nik_pekerja', 'jabatan_pekerja', 'alamat_pekerja', 'departemen'].includes(nama)) {
    return GRUP.worker;
  }
  if (
    ['nomor_surat', 'nomor_peraturan', 'nomor_perjanjian', 'tempat', 'tanggal_surat', 'tanggal_berlaku', 'tanggal_pengesahan', 'tanggal_perjanjian', 'masa_berlaku'].includes(nama)
  ) return GRUP.document;
  if (
    ['jenis_cuti', 'tanggal_mulai', 'tanggal_selesai', 'durasi_cuti', 'sisa_cuti_sebelum', 'perempuan', 'upah_bulanan_kia', 'kondisi_khusus_kia_terkonfirmasi', 'tanggal_masuk_kembali'].includes(nama)
  ) return GRUP.leave;
  if (
    ['ketentuan_hari_libur', 'jabatan_dikecualikan_lembur', 'peraturan_lain'].includes(nama)
  ) return GRUP.policy;
  if (['prosedur_terkonfirmasi', 'persetujuan_terkonfirmasi'].includes(nama) || (field.harusSama !== undefined && field.harusSama !== null)) {
    return GRUP.confirmation;
  }
  if (
    ['masa_kerja_bulan', 'upah_bulanan', 'upah_pokok', 'gaji_pokok', 'tunjangan_tetap', 'tunjangan_tidak_tetap', 'gaji_pokok_lama', 'tunjangan_tetap_lama', 'tunjangan_tidak_tetap_lama', 'upah_minimum', 'status_pekerja', 'bentuk_hubungan_kerja', 'alasan_phk', 'tanggal_efektif', 'tanggal_pemberitahuan', 'tanggal_mulai_kontrak', 'tanggal_mulai_kerja', 'tanggal_akhir_kontrak', 'tanggal_berlaku', 'unit_lokasi_kerja', 'uraian_pekerjaan', 'tanggal_pembayaran_upah', 'jam_mulai', 'jam_selesai', 'kota_penyelesaian_sengketa', 'masa_percobaan_bulan', 'usia_pensiun', 'nama_atasan', 'jabatan_atasan', 'alasan_cuti', 'uraian_dasar_final', 'dasar_penyesuaian', 'keterangan_penyesuaian'].includes(nama)
  ) return GRUP.employment;
  return GRUP.other;
}

export function kelompokkanField(fields: DokumenFieldInfo[]): Array<GrupField & { fields: DokumenFieldInfo[] }> {
  const peta = new Map<string, GrupField & { fields: DokumenFieldInfo[] }>();
  for (const field of fields) {
    const grup = grupField(field);
    if (!peta.has(grup.id)) peta.set(grup.id, { ...grup, fields: [] });
    peta.get(grup.id)!.fields.push(field);
  }
  return [...peta.values()].sort(
    (a, b) => URUTAN.indexOf(a.id) - URUTAN.indexOf(b.id),
  );
}

const LABEL_OVERRIDE: Record<string, string> = {
  upah_bulanan: 'Upah pokok + tunjangan tetap',
  upah_bulanan_kia: 'Upah bulanan selama cuti melahirkan',
  masa_kerja_bulan: 'Masa kerja',
  bentuk_hubungan_kerja: 'Status hubungan kerja',
  alasan_phk: 'Alasan pemutusan hubungan kerja (PHK)',
  prosedur_terkonfirmasi: 'Prosedur PHK sudah saya pastikan',
  persetujuan_terkonfirmasi: 'Persetujuan pihak berwenang sudah saya pastikan',
  kondisi_khusus_kia_terkonfirmasi: 'Kondisi khusus perpanjangan cuti sudah saya pastikan',
  perempuan: 'Pekerja berjenis kelamin perempuan',
  nik_pekerja: 'NIK pekerja',
  sisa_cuti_sebelum: 'Sisa cuti tahunan yang tersedia',
  tanggal_pemberitahuan: 'Tanggal pemberitahuan rencana PHK',
  tanggal_efektif: 'Tanggal PHK mulai berlaku',
  uraian_dasar_final: 'Ringkasan proses penyelesaian',
  tanggal_pembayaran_upah: 'Tanggal pembayaran upah setiap bulan',
};

export function labelField(field: DokumenFieldInfo): string {
  return LABEL_OVERRIDE[field.nama] ?? field.label;
}

const HELP_FIELD: Record<string, string> = {
  masa_kerja_bulan: 'Isi dalam tahun dan bulan. Contoh: 10 tahun 0 bulan.',
  upah_bulanan: 'Dasar perhitungan pesangon dan UPMK adalah upah pokok ditambah tunjangan tetap. Jangan masukkan tunjangan tidak tetap.',
  gaji_pokok: 'Upah dasar sebelum tunjangan, bukan total gaji.',
  tunjangan_tetap: 'Tunjangan yang dibayar tetap setiap bulan. Isi 0 bila tidak ada.',
  tunjangan_tidak_tetap: 'Tunjangan yang besarannya berubah. Isi 0 bila tidak ada.',
  gaji_pokok_lama: 'Komponen upah sebelum penyesuaian. Isi 0 bila tidak ada.',
  tunjangan_tetap_lama: 'Tunjangan tetap sebelum penyesuaian. Isi 0 bila tidak ada.',
  tunjangan_tidak_tetap_lama: 'Tunjangan tidak tetap sebelum penyesuaian. Isi 0 bila tidak ada.',
  upah_minimum: 'Data UMP/UMK tidak diverifikasi sistem. Kesesuaian upah minimum perlu dicek manual.',
  status_pekerja: 'Dokumen ini untuk upah bulanan. Skema harian lepas dan borongan belum didukung.',
  dasar_penyesuaian: 'Pilih alasan penyesuaian yang paling sesuai dengan kondisi sebenarnya.',
  keterangan_penyesuaian: 'Penjelasan singkat mengenai dasar penyesuaian.',
  upah_bulanan_kia: 'Dipakai untuk menghitung upah selama cuti melahirkan.',
  upah_pokok: 'Upah dasar sebelum tunjangan.',
  tanggal_pembayaran_upah: 'Isi tanggal 1 sampai 31.',
  masa_percobaan_bulan: 'Isi 0 bila tidak ada masa percobaan.',
  usia_pensiun: 'Usia pensiun yang disepakati dalam perjanjian.',
  unit_lokasi_kerja: 'Contoh: Kantor Pusat atau Cabang Surakarta.',
  uraian_pekerjaan: 'Tuliskan tugas utama pekerja secara singkat.',
  kota_penyelesaian_sengketa: 'Kota atau kabupaten tempat sengketa akan diselesaikan.',
  nomor_surat: 'Contoh: 001/PHK/2026. Sesuaikan dengan penomoran perusahaan.',
  nomor_peraturan: 'Contoh: 001/PP/2026.',
  nomor_perjanjian: 'Contoh: 001/PKWT/2026.',
  tempat: 'Kota atau kabupaten tempat surat dibuat.',
  sisa_cuti_sebelum: 'Isi saldo cuti tahunan yang benar-benar tersedia, dalam hari kerja.',
  jenis_cuti: 'Pilihan ini menentukan pemeriksaan hak dan dasar hukum yang dipakai.',
  durasi_cuti: 'Isi jumlah hari kerja atau bulan sesuai jenis cuti.',
  perempuan: 'Diperlukan untuk cuti haid atau keguguran.',
  kondisi_khusus_kia_terkonfirmasi: 'Centang hanya bila kondisi khusus perpanjangan cuti melahirkan sudah dipastikan.',
  prosedur_terkonfirmasi: 'Centang hanya bila pemberitahuan, perundingan, dan proses penyelesaian sudah benar-benar dilakukan. Sistem tidak memverifikasi bukti.',
  persetujuan_terkonfirmasi: 'Centang hanya bila pihak berwenang sudah menyetujui permohonan ini.',
  alasan_phk: 'Pilih alasan yang paling sesuai dengan kondisi sebenarnya. Pilihan ini memengaruhi hak dan perhitungan.',
  bentuk_hubungan_kerja: 'Pilih status pekerja yang sebenarnya. Surat PHK otomatis saat ini hanya tersedia untuk karyawan tetap (PKWTT).',
  tanggal_pemberitahuan: 'Tanggal perusahaan menyampaikan rencana PHK. Tidak boleh setelah tanggal berlaku.',
  tanggal_efektif: 'Tanggal hubungan kerja berakhir.',
  uraian_dasar_final: 'Ringkas proses yang benar-benar terjadi, misalnya perundingan bipartit.',
  ketentuan_hari_libur: 'Tuliskan hari libur resmi dan cuti bersama yang berlaku di perusahaan.',
  jabatan_dikecualikan_lembur: 'Tuliskan jabatan yang tidak mendapat lembur, atau "Tidak ada".',
  masa_berlaku: 'Contoh: 2 tahun sejak tanggal berlaku.',
  tanggal_masuk_kembali: 'Tanggal pekerja diperkirakan masuk kembali.',
  nik_pekerja: 'Nomor induk kependudukan, bukan nomor kartu BPJS.',
};

export function helpField(field: DokumenFieldInfo): string | undefined {
  if (field.bantuan?.trim()) return field.bantuan;
  return HELP_FIELD[field.nama];
}

const PLACEHOLDER_FIELD: Record<string, string> = {
  nama_perusahaan: 'PT Contoh Sejahtera',
  alamat_perusahaan: 'Jalan, nomor, kota',
  kontak_perusahaan: 'Nomor telepon atau email',
  nama_penandatangan: 'Nama lengkap penandatangan',
  jabatan_penandatangan: 'Direktur / Manajer SDM',
  nama_pekerja: 'Nama lengkap pekerja',
  nik_pekerja: '16 digit NIK',
  jabatan_pekerja: 'Staf Administrasi',
  alamat_pekerja: 'Alamat lengkap pekerja',
  departemen: 'SDM dan Umum',
  nomor_surat: '001/PHK/2026',
  nomor_peraturan: '001/PP/2026',
  nomor_perjanjian: '001/PKWT/2026',
  tempat: 'Surakarta',
  unit_lokasi_kerja: 'Kantor Pusat',
  uraian_pekerjaan: 'Tugas utama pekerja',
  kota_penyelesaian_sengketa: 'Surakarta',
  masa_berlaku: '2 tahun',
  gaji_pokok: '5000000',
  gaji_pokok_lama: '5000000',
  upah_minimum: '2000000',
  ketentuan_hari_libur: 'Hari libur resmi dan cuti bersama',
  jabatan_dikecualikan_lembur: 'Manajer dan Kepala Bagian',
  nama_atasan: 'Nama atasan langsung',
  jabatan_atasan: 'Manajer SDM',
  alasan_cuti: 'Contoh: keperluan keluarga',
  uraian_dasar_final: 'Contoh: perundingan bipartit telah dilaksanakan.',
  sisa_cuti_sebelum: '8',
  durasi_cuti: '5',
  tanggal_pembayaran_upah: '25',
  masa_percobaan_bulan: '3',
  usia_pensiun: '58',
};

export function placeholderField(field: DokumenFieldInfo): string | undefined {
  return field.placeholder?.trim() || PLACEHOLDER_FIELD[field.nama] || field.contoh?.trim();
}

const LABEL_PILIHAN: Record<string, Record<string, string>> = {
  bentuk_hubungan_kerja: {
    PKWTT: 'Karyawan tetap (PKWTT)',
    PKWT: 'Karyawan kontrak (PKWT)',
  },
  status_pekerja: {
    PKWTT: 'Karyawan tetap (PKWTT)',
    PKWT: 'Karyawan kontrak (PKWT)',
  },
  dasar_penyesuaian: {
    'Peninjauan berkala': 'Peninjauan berkala',
    'Kenaikan upah minimum': 'Kenaikan upah minimum',
    'Promosi/jabatan': 'Promosi atau perubahan jabatan',
    Kesepakatan: 'Kesepakatan para pihak',
    Lainnya: 'Lainnya',
  },
  jenis_cuti: {
    tahunan: 'Cuti tahunan',
    haid: 'Cuti haid',
    keguguran: 'Cuti keguguran',
    menikah: 'Cuti menikah',
    keluarga_2_hari: 'Cuti keluarga 2 hari',
    kematian_serumah: 'Cuti kematian anggota serumah',
    melahirkan: 'Cuti melahirkan',
  },
  alasan_phk: {
    EfisiensiRugi: 'Efisiensi karena perusahaan rugi',
    EfisiensiMencegahRugi: 'Efisiensi untuk mencegah kerugian',
    MengundurkanDiri: 'Pekerja mengundurkan diri',
    Pensiun: 'Pensiun',
    MeninggalDunia: 'Pekerja meninggal dunia',
    Pailit: 'Perusahaan pailit',
    Mangkir: 'Pekerja mangkir',
    PelanggaranSP: 'Pelanggaran surat peringatan',
  },
};

export function labelPilihanField(field: DokumenFieldInfo, value: string): string {
  return field.labelPilihan?.[value] ?? LABEL_PILIHAN[field.nama]?.[value] ?? labelPilihanDasar(value);
}

const DESKRIPSI_PILIHAN: Record<string, Record<string, string>> = {
  jenis_cuti: {
    tahunan: 'Cuti tahunan berbayar setelah memenuhi masa kerja.',
    haid: 'Untuk pekerja perempuan pada hari pertama dan kedua haid.',
    keguguran: 'Cuti karena keguguran.',
    menikah: 'Cuti karena pernikahan pekerja.',
    keluarga_2_hari: 'Untuk peristiwa keluarga tertentu.',
    kematian_serumah: 'Untuk kematian anggota keluarga serumah.',
    melahirkan: 'Cuti melahirkan, termasuk kemungkinan perpanjangan.',
  },
  bentuk_hubungan_kerja: {
    PKWTT: 'Hubungan kerja tanpa batas waktu.',
    PKWT: 'Hubungan kerja dengan jangka waktu tertentu.',
  },
  status_pekerja: {
    PKWTT: 'Hubungan kerja tanpa batas waktu.',
    PKWT: 'Hubungan kerja dengan jangka waktu tertentu.',
  },
};

export function deskripsiPilihanField(field: DokumenFieldInfo, value: string): string | undefined {
  return field.deskripsiPilihan?.[value] ?? DESKRIPSI_PILIHAN[field.nama]?.[value];
}

export function formatRupiahInput(nilai: unknown): string {
  if (nilai === undefined || nilai === null || nilai === '') return '';
  const teks = String(nilai);
  if (!/^\d+$/.test(teks)) return teks;
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Number(teks));
}

/** Normalisasi rupiah utuh. Input tidak valid dipertahankan apa adanya. */
export function parseRupiahInput(teks: string): string {
  const asli = teks.trim();
  if (!asli) return '';
  const tanpaRp = asli.replace(/^Rp\.?\s*/i, '').trim();
  if (/^\d+$/.test(tanpaRp)) return tanpaRp;
  if (/^\d{1,3}(\.\d{3})+$/.test(tanpaRp)) return tanpaRp.replace(/\./g, '');
  return asli;
}

export function validasiNumerik(
  fields: DokumenFieldInfo[],
  fakta: Record<string, unknown>,
): Record<string, string> {
  const hasil: Record<string, string> = {};
  for (const field of fields) {
    if (!tampilField(field, fakta)) continue;
    if (field.nama === 'masa_kerja_bulan') continue;
    const nilai = fakta[field.nama];
    if (nilai === undefined || nilai === null || String(nilai).trim() === '') continue;
    if (field.format === 'idr') {
      const kanonik = parseRupiahInput(String(nilai));
      if (!/^\d+$/.test(kanonik)) {
        hasil[field.nama] =
          'Masukkan rupiah tanpa tanda minus atau pecahan, misalnya 5.000.000.';
      } else if (!Number.isSafeInteger(Number(kanonik))) {
        hasil[field.nama] = 'Nominal rupiah terlalu besar.';
      }
      continue;
    }
    if (field.tipe === 'integer' || field.tipe === 'decimal') {
      const angka = Number(String(nilai).replace(',', '.'));
      if (!Number.isFinite(angka)) {
        hasil[field.nama] = 'Masukkan angka yang valid.';
      } else if (field.tipe === 'integer' && !Number.isSafeInteger(angka)) {
        hasil[field.nama] = 'Masukkan angka bulat yang wajar.';
      }
    }
  }
  return hasil;
}

export function tahunBulanDariBulan(total: unknown): { tahun: string; bulan: string } {
  if (total === undefined || total === null || total === '') {
    return { tahun: '', bulan: '' };
  }
  const angka = Number(total);
  if (!Number.isInteger(angka) || angka < 0) return { tahun: '', bulan: '' };
  return {
    tahun: String(Math.floor(angka / 12)),
    bulan: String(angka % 12),
  };
}

export function bulanDariTahunBulan(tahun: string, bulan: string): string {
  const tRaw = String(tahun).trim();
  const bRaw = String(bulan).trim();
  if (!tRaw && !bRaw) return '';
  const t = Number(tRaw || 0);
  const b = Number(bRaw || 0);
  if (!Number.isInteger(t) || t < 0) return '';
  if (!Number.isInteger(b) || b < 0 || b > 11) return '';
  return String(t * 12 + b);
}
