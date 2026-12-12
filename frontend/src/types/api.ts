/** Kontrak API dari backend (mirror `backend/app/schemas.py`). */

export interface ButirKetentuan {
  topik: string;
  jenis: string;
  pasal: string;
  norma: string;
  /** Halaman resmi peraturan (JDIH/BPK). */
  tautan?: string | null;
}

export interface SlotField {
  nama: string;
  nilai: unknown;
  wajib: boolean;
  terisi: boolean;
}

export interface Slot {
  topik: string;
  fields: SlotField[];
  kurang: string[];
}

/**
 * Respons POST /chat. Field bersifat opsional karena isinya bergantung pada
 * `mode` (contoh / klarifikasi / inferensi / retrieval).
 */
export interface ChatResponse {
  mode: string;
  pesan?: string | null;
  pertanyaan?: string | null;
  pilihan?: string[] | null;
  kurang?: string[] | null;
  scope?: Record<string, unknown> | null;
  hak?: string[] | null;
  rincian?: Record<string, number | string> | null;
  nominal?: number | null;
  pasal?: string[] | null;
  butir?: ButirKetentuan[] | null;
  narasi?: string | null;
  slot?: Slot | null;
  state?: Record<string, unknown> | null;
  catatan?: string;
}

/** GET /ketentuan/dokumen — jenis dokumen yang bisa disusun. */
export interface DokumenPreset {
  id: string;
  nama: string;
  deskripsi?: string | null;
}

/** Satu klausul dalam draf dokumen (POST /dokumen). */
export interface DokumenButir {
  bagian: string;
  urutan: number;
  topik: string[];
  wajib: boolean;
  template: string;
  butir: ButirKetentuan[];
}

/** GET /dokumen/templates — ringkasan varian template. */
export interface DokumenTemplateRingkas {
  kode: string;
  preset: string;
  judul: string;
  status: string;
  butuhInferensi: boolean;
  jumlahField: number;
  jumlahBagian: number;
}

/** Metadata satu field input dari GET /dokumen/templates/{kode}. */
export interface DokumenFieldInfo {
  nama: string;
  label: string;
  tipe: string;
  wajib: boolean;
  wajibSaat?: Record<string, unknown> | null;
  tampilSaat?: Record<string, unknown> | null;
  harusSama?: unknown;
  minimum?: number | null;
  maximum?: number | null;
  minimumEksklusif?: number | null;
  pilihan: string[];
  format?: string | null;
  bantuan?: string | null;
  placeholder?: string | null;
  contoh?: string | null;
  labelPilihan?: Record<string, string> | null;
  deskripsiPilihan?: Record<string, string> | null;
}

export interface DokumenBagianInfo {
  id: string;
  judul: string;
  tipe: string;
  kondisi?: Record<string, unknown> | null;
  referensi: string[];
  statusReview?: string | null;
  terkunci?: boolean;
  alasanKunci?: string | null;
}

export interface DokumenReasoningInfo {
  strategi: string;
  topik: string;
  pemilih: string;
  pemetaanInput: Record<string, string>;
  kontrakDiizinkan: string[];
  cabang: string[];
}

/** Metadata lengkap satu template. */
export interface DokumenTemplateDetail {
  kode: string;
  preset: string;
  judul: string;
  status: string;
  fields: DokumenFieldInfo[];
  validation: string[];
  bagian: DokumenBagianInfo[];
  reasoning?: DokumenReasoningInfo | null;
  catatanReview: string[];
}

export interface DokumenReferensi {
  iri: string;
  pasal?: string | null;
  tautan?: string | null;
  topik: string[];
  ditemukan: boolean;
}

export interface DokumenBagian {
  id: string;
  judul: string;
  tipe: string;
  teks: string;
  referensi: DokumenReferensi[];
  terkunci?: boolean;
  alasanKunci?: string | null;
}

export interface DokumenInferensi {
  topik: string;
  hak: string[];
  rincian: Record<string, unknown>;
  nominal?: number | null;
  pasal: string[];
}

/** Respons POST /dokumen. */
export interface DokumenResponse {
  mode: string;
  dokumen: string;
  judul: string;
  wajib: DokumenButir[];
  opsional: DokumenButir[];
  template: string;
  pasal: string[];
  catatan?: string;
  preset?: string;
  status?: string;
  lengkap?: boolean;
  bagian?: DokumenBagian[];
  nilai?: Record<string, unknown>;
  referensi?: DokumenReferensi[];
  peringatan?: string[];
  inferensi?: DokumenInferensi | null;
}

/** Request POST /dokumen. */
export interface DokumenRequest {
  sesi: string;
  dokumen: string;
  topik?: string[];
  fakta?: Record<string, unknown>;
}

/** Respons POST /ketentuan. */
export interface KetentuanResponse {
  mode: string;
  scope?: Record<string, unknown> | null;
  butir: ButirKetentuan[];
  narasi?: string | null;
  catatan?: string;
}
