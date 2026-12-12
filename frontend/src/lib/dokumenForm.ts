import type { DokumenFieldInfo, DokumenTemplateDetail } from '../types/api';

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
  const kondisional = field.wajibSaat && Object.keys(field.wajibSaat).length > 0;
  return !kondisional || kondisiAktif(field.wajibSaat, fakta);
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
    deskripsi: 'Pernyataan administratif yang wajib dikonfirmasi.',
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
  if (['prosedur_terkonfirmasi', 'persetujuan_terkonfirmasi'].includes(nama) || field.harusSama !== undefined) {
    return GRUP.confirmation;
  }
  if (
    ['masa_kerja_bulan', 'upah_bulanan', 'upah_pokok', 'tunjangan_tetap', 'tunjangan_tidak_tetap', 'bentuk_hubungan_kerja', 'alasan_phk', 'tanggal_efektif', 'tanggal_pemberitahuan', 'tanggal_mulai_kontrak', 'tanggal_mulai_kerja', 'tanggal_akhir_kontrak', 'unit_lokasi_kerja', 'uraian_pekerjaan', 'tanggal_pembayaran_upah', 'jam_mulai', 'jam_selesai', 'kota_penyelesaian_sengketa', 'masa_percobaan_bulan', 'usia_pensiun', 'nama_atasan', 'jabatan_atasan', 'alasan_cuti', 'uraian_dasar_final'].includes(nama)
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
  upah_bulanan: 'Upah bulanan (dasar perhitungan)',
  upah_bulanan_kia: 'Upah bulanan untuk cuti melahirkan',
  masa_kerja_bulan: 'Masa kerja',
  bentuk_hubungan_kerja: 'Bentuk hubungan kerja',
  alasan_phk: 'Alasan PHK',
  prosedur_terkonfirmasi: 'Proses penyelesaian sudah dikonfirmasi',
  persetujuan_terkonfirmasi: 'Persetujuan sudah dikonfirmasi',
  kondisi_khusus_kia_terkonfirmasi: 'Kondisi khusus cuti melahirkan sudah dikonfirmasi',
  nik_pekerja: 'NIK pekerja',
  sisa_cuti_sebelum: 'Saldo cuti tahunan sebelum pengajuan',
};

export function labelField(field: DokumenFieldInfo): string {
  return LABEL_OVERRIDE[field.nama] ?? field.label;
}

const HELP_FIELD: Record<string, string> = {
  masa_kerja_bulan: 'Bisa diisi dalam tahun dan bulan. Nilai dikirim sebagai total bulan.',
  upah_bulanan: 'Dipakai untuk menghitung pesangon dan UPMK.',
  upah_bulanan_kia: 'Dipakai untuk menghitung upah selama cuti melahirkan.',
  sisa_cuti_sebelum: 'Isi saldo cuti tahunan yang benar-benar tersedia.',
  perempuan: 'Diperlukan untuk cuti haid atau keguguran.',
  kondisi_khusus_kia_terkonfirmasi: 'Diperlukan bila durasi cuti melahirkan lebih dari 3 bulan.',
  prosedur_terkonfirmasi: 'Dokumen keputusan hanya dibuat setelah prosedur dikonfirmasi.',
  persetujuan_terkonfirmasi: 'Dokumen persetujuan hanya dibuat setelah pihak berwenang menyetujui.',
  alasan_phk: 'Pilih alasan yang didukung perhitungan pesangon.',
};

export function helpField(field: DokumenFieldInfo): string | undefined {
  return HELP_FIELD[field.nama];
}

export function formatRupiahInput(nilai: unknown): string {
  if (nilai === undefined || nilai === null || nilai === '') return '';
  const angka = Number(String(nilai).replace(/[^\d,-]/g, '').replace(',', '.'));
  if (!Number.isFinite(angka)) return String(nilai);
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(angka);
}

export function parseRupiahInput(teks: string): string {
  const bersih = teks.replace(/[^\d]/g, '');
  return bersih;
}

export function tahunBulanDariBulan(total: unknown): { tahun: string; bulan: string } {
  const angka = Number(total);
  if (!Number.isFinite(angka) || angka < 0) return { tahun: '', bulan: '' };
  return {
    tahun: String(Math.floor(angka / 12)),
    bulan: String(angka % 12),
  };
}

export function bulanDariTahunBulan(tahun: string, bulan: string): string {
  const t = Math.max(0, Math.trunc(Number(tahun) || 0));
  const b = Math.max(0, Math.min(11, Math.trunc(Number(bulan) || 0)));
  return String(t * 12 + b);
}
