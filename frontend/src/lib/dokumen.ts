import type { DokumenPreset, DokumenTemplateRingkas } from '../types/api';

/** Varian template yang dipetakan backend ke satu preset ontology. */
export function templateUntukPreset(
  preset: DokumenPreset | null,
  templates: readonly DokumenTemplateRingkas[],
): DokumenTemplateRingkas[] {
  if (!preset) return [];
  return templates.filter((item) => item.preset === preset.id);
}

export function templateDariKode(
  kode: string | null | undefined,
  templates: readonly DokumenTemplateRingkas[],
): DokumenTemplateRingkas | null {
  if (!kode) return null;
  return templates.find((item) => item.kode === kode) ?? null;
}

/** `false` berarti preset hanya punya alur rujukan pasal dan editor manual. */
export function bisaDraf(
  preset: DokumenPreset | null,
  templates: readonly DokumenTemplateRingkas[],
): boolean {
  return templateUntukPreset(preset, templates).length > 0;
}

/**
 * Label pembacaan untuk nilai select. Nilai yang dikirim tetap identifier
 * ontology, misalnya `EfisiensiRugi` atau `keluarga_2_hari`.
 */
export function labelPilihan(value: string): string {
  const rapi = value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!rapi) return value;
  return rapi.charAt(0).toUpperCase() + rapi.slice(1);
}

/**
 * Topik yang lazim dipakai tiap jenis dokumen.
 *
 * Ini HANYA penanda & urutan chip — bukan penyaring wajib. KB memetakan
 * peraturan (bukan norma) ke dokumen, sehingga satu dokumen ikut menarik
 * norma lintas topik (mis. Surat Cuti membawa pasal PHK). Pasal yang relevan
 * bisa bertopik lain (cuti melahirkan ada di KIA), jadi semua topik tetap
 * bisa dibuka.
 */
export const TOPIK_UTAMA: Record<string, string[]> = {
  DokumenPeraturanPerusahaan: [],
  DokumenSuratCuti: ['Cuti', 'KIA'],
  DokumenSuratPerintahLembur: ['Lembur'],
  DokumenSlipUpah: ['Upah'],
  DokumenPKWT: ['PKWT'],
  DokumenPKWTT: ['PKWT'],
  DokumenSuratPHK: ['PHK'],
  DokumenRPTKA: ['TKA'],
  DokumenPerjanjianAlihDaya: ['AlihDaya'],
  DokumenPendaftaranJamsos: ['Jamsos'],
};

export function topikUtama(preset: DokumenPreset | null): string[] {
  if (!preset) return [];
  return TOPIK_UTAMA[preset.id] ?? [];
}

/** Nama berkas unduhan: "peraturan-perusahaan-pt-maju-jaya.md". */
export function namaBerkas(judul: string, namaPerusahaan?: string): string {
  return `${namaBerkasDasar(judul, namaPerusahaan)}.md`;
}

export function namaBerkasEkspor(
  judul: string,
  namaPerusahaan: string | undefined,
  ekstensi: 'docx' | 'pdf' | 'md',
): string {
  return `${namaBerkasDasar(judul, namaPerusahaan)}.${ekstensi}`;
}

function namaBerkasDasar(judul: string, namaPerusahaan?: string): string {
  const dasar = [judul, namaPerusahaan].filter((item) => item && item.trim().length > 0).join(' ');
  const slug = dasar
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'dokumen';
}

const BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

/** `2026-12-01` -> `1 Desember 2026` (dipakai header dokumen). */
export function formatTanggalPanjang(iso: string): string {
  if (!iso) return '-';
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!cocok) return iso;
  const bulan = BULAN[Number(cocok[2]) - 1];
  if (!bulan) return iso;
  return `${Number(cocok[3])} ${bulan} ${cocok[1]}`;
}

/** Judul dokumen bertemplat: `Peraturan Perusahaan PT X`. */
export function judulDokumen(namaDokumen: string, namaPerusahaan: string): string {
  const bersih = namaPerusahaan.trim();
  return bersih ? `${namaDokumen} ${bersih}` : namaDokumen;
}

/**
 * Entri lama menyimpan draf dari backend (template penuh). Buang baris
 * header-nya agar tidak dobel saat dibuka di editor.
 */
export function badanDrafLama(template: string): string {
  const baris = template.split('\n');
  let mulai = 0;
  if (baris[0]?.startsWith('# ')) {
    let i = 1;
    while (i < baris.length && baris[i].trim() !== '') i += 1;
    while (i < baris.length && baris[i].trim() === '') i += 1;
    mulai = i;
  }
  return baris.slice(mulai).join('\n').trim();
}
