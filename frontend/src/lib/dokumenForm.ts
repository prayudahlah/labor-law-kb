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
