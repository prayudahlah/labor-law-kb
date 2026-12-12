import type {
  ButirKetentuan,
  DokumenPreset,
  DokumenRequest,
  DokumenResponse,
  DokumenTemplateDetail,
  DokumenTemplateRingkas,
  KetentuanResponse,
} from '../types/api';
import { getJSON, postJSON } from './client';

/** GET /ketentuan/dokumen — 10 jenis dokumen beserta nama & deskripsinya. */
export function daftarDokumen(): Promise<DokumenPreset[]> {
  return getJSON<DokumenPreset[]>('/ketentuan/dokumen');
}

/** GET /dokumen/templates — varian template yang tersedia di backend. */
export function daftarTemplate(): Promise<DokumenTemplateRingkas[]> {
  return getJSON<DokumenTemplateRingkas[]>('/dokumen/templates');
}

/** GET /dokumen/templates/{kode} — metadata field dan kondisi template. */
export function detailTemplate(kode: string): Promise<DokumenTemplateDetail> {
  return getJSON<DokumenTemplateDetail>(
    `/dokumen/templates/${encodeURIComponent(kode)}`,
  );
}

/** POST /ketentuan dengan `dokumen` — daftar pasal yang perlu dipertimbangkan. */
export async function ketentuanDokumen(
  id: string,
  narasi = false,
): Promise<ButirKetentuan[]> {
  const hasil = await postJSON<KetentuanResponse>('/ketentuan', {
    dokumen: id,
    narasi,
  });
  return hasil.butir ?? [];
}

/** POST /dokumen — susun draf. Hanya jenis dokumen yang punya template. */
export function susunDokumen(request: DokumenRequest): Promise<DokumenResponse> {
  return postJSON<DokumenResponse>('/dokumen', request);
}
