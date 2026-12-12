import type {
  DokumenBagian,
  DokumenReferensi,
  DokumenResponse,
} from '../types/api';

export const DISCLAIMER_DOKUMEN = 'Draf, bukan nasihat hukum.';

export type LayoutBagian =
  | 'letterhead'
  | 'meta'
  | 'identity'
  | 'body'
  | 'clause'
  | 'assessment'
  | 'compensation'
  | 'signature';

export interface BagianModel {
  id: string;
  judul: string;
  layout: LayoutBagian;
  teks: string;
  referensi: DokumenReferensi[];
  diedit?: boolean;
}

export interface ModelDokumen {
  kode: string;
  judul: string;
  bagian: BagianModel[];
  nilai: Record<string, unknown>;
  referensi: DokumenReferensi[];
  peringatan: string[];
  disclaimer: string;
}

const KOMPENSASI_PHK = new Set([
  'pesangon',
  'upmk',
  'uph',
  'uang_pisah',
  'total',
]);

export function layoutBagian(kode: string, bagian: DokumenBagian): LayoutBagian {
  if (bagian.id === 'kop') {
    return kode === 'permohonan_cuti' ? 'meta' : 'letterhead';
  }
  if (bagian.tipe === 'header') return 'letterhead';
  if (bagian.tipe === 'signature' || bagian.id === 'tanda_tangan') return 'signature';
  if (bagian.tipe === 'assessment' || bagian.id === 'hak') return 'assessment';
  if (kode.endsWith('_phk') && KOMPENSASI_PHK.has(bagian.id)) return 'compensation';
  if (kode === 'pkwt' || kode === 'pkwtt' || kode === 'peraturan_perusahaan') {
    return 'clause';
  }
  if (['identitas', 'otoritas', 'tujuan', 'rincian'].includes(bagian.id)) {
    return 'identity';
  }
  if (bagian.id === 'kop') return 'letterhead';
  return 'body';
}

export function buatModel(draf: DokumenResponse, kode: string): ModelDokumen {
  const bagianSumber = draf.bagian ?? [];
  const bagian: BagianModel[] = bagianSumber.length
    ? bagianSumber.map((item) => ({
        id: item.id,
        judul: item.judul,
        layout: layoutBagian(kode, item),
        teks: item.teks.replace(/([.!?])\1+/g, '$1'),
        referensi: item.referensi ?? [],
      }))
    : [
        {
          id: 'isi',
          judul: draf.judul,
          layout: 'body',
          teks: draf.template.replace(/^# .+\n+/, '').trim(),
          referensi: [],
        },
      ];

  return {
    kode,
    judul: draf.judul,
    bagian,
    nilai: draf.nilai ?? {},
    referensi: draf.referensi ?? [],
    peringatan: draf.peringatan ?? [],
    disclaimer: DISCLAIMER_DOKUMEN,
  };
}

export function serialisasiMarkdown(model: ModelDokumen): string {
  const baris: string[] = [`# ${model.judul}`, ''];
  for (const item of model.bagian) {
    if (!['letterhead', 'signature', 'identity', 'meta'].includes(item.layout)) {
      baris.push(`## ${item.judul}`, '');
    }
    baris.push(item.teks, '');
  }
  const refs = referensiUnik(model);
  if (refs.length > 0) {
    baris.push('## Lampiran: Daftar Rujukan Hukum', '');
    for (const ref of refs) {
      if (ref.pasal) baris.push(`- ${ref.pasal}`);
    }
    baris.push('');
  }
  baris.push(model.disclaimer);
  return baris.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function referensiUnik(model: ModelDokumen): DokumenReferensi[] {
  const peta = new Map<string, DokumenReferensi>();
  for (const item of model.bagian) {
    for (const ref of item.referensi) {
      if (!ref.ditemukan) continue;
      const kunci = ref.pasal ?? ref.iri;
      if (!peta.has(kunci)) peta.set(kunci, ref);
    }
  }
  for (const ref of model.referensi) {
    if (!ref.ditemukan) continue;
    const kunci = ref.pasal ?? ref.iri;
    if (!peta.has(kunci)) peta.set(kunci, ref);
  }
  return [...peta.values()];
}

export function paragraf(teks: string): string[] {
  return teks
    .split(/\n\s*\n/)
    .map((item) => item.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean);
}

export function barisIdentitas(teks: string): Array<{ label: string; value: string }> {
  return teks
    .split('\n')
    .map((baris) => baris.trim())
    .filter(Boolean)
    .map((baris) => {
      const pisah = baris.indexOf(':');
      if (pisah <= 0) return { label: '', value: baris };
      const label = baris.slice(0, pisah).trim();
      const value = baris.slice(pisah + 1).trim();
      if (!value) return { label: '', value: label };
      return { label, value };
    });
}

export interface BarisKompensasi {
  label: string;
  bulan?: number;
  nominal?: number;
  total?: boolean;
}

function angka(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

export function barisKompensasi(model: ModelDokumen): BarisKompensasi[] {
  const nilai = model.nilai;
  const hasil: BarisKompensasi[] = [];
  const tambah = (label: string, kunciBulan: string, kunciNominal: string) => {
    const bulan = angka(nilai[kunciBulan]);
    const nominal = angka(nilai[kunciNominal]);
    if (bulan !== undefined || nominal !== undefined) {
      hasil.push({ label, bulan, nominal });
    }
  };
  tambah('Uang pesangon', 'bulan_up', 'nominal_up');
  tambah('UPMK', 'bulan_upmk', 'nominal_upmk');
  if (hasil.length > 0) {
    hasil.push({
      label: 'Total UP + UPMK',
      bulan: angka(nilai.total_bulan),
      nominal: angka(nilai.nominal_total),
      total: true,
    });
  }
  return hasil;
}
