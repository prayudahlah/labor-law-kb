import type {
  DokumenBagian,
  DokumenReferensi,
  DokumenResponse,
} from '../types/api';

export const DISCLAIMER_DOKUMEN = 'Draf, bukan nasihat hukum.';

export type ProfilDokumen = 'kontrak' | 'peraturan' | 'surat' | 'keputusan';

export type LayoutBagian =
  | 'letterhead'
  | 'meta'
  | 'title_meta'
  | 'opening'
  | 'identity'
  | 'body'
  | 'clause'
  | 'verification'
  | 'compensation'
  | 'signature';

export interface BagianModel {
  id: string;
  judul: string;
  layout: LayoutBagian;
  teks: string;
  meta?: string[];
  nomor?: number;
  referensi: DokumenReferensi[];
  diedit?: boolean;
  terkunci?: boolean;
  alasanKunci?: string;
}

export interface ModelDokumen {
  kode: string;
  judul: string;
  profil: ProfilDokumen;
  bagian: BagianModel[];
  nilai: Record<string, unknown>;
  referensi: DokumenReferensi[];
  peringatan: string[];
  disclaimer: string;
  judulSebelumId?: string;
  posisiTandaTangan: 'kiri' | 'kanan' | 'dua';
}

const KOMPENSASI_TABEL = new Set(['pesangon', 'upmk']);

export function profilDokumen(kode: string): ProfilDokumen {
  if (kode === 'pkwt' || kode === 'pkwtt') return 'kontrak';
  if (kode === 'peraturan_perusahaan') return 'peraturan';
  if (kode === 'penetapan_upah' || kode === 'penyesuaian_upah') return 'surat';
  if (kode.endsWith('_phk')) return 'keputusan';
  return 'surat';
}

function posisiTandaTangan(kode: string): 'kiri' | 'kanan' | 'dua' {
  if (kode === 'pkwt' || kode === 'pkwtt') return 'dua';
  if (kode === 'permohonan_cuti') return 'kiri';
  return 'kanan';
}

function judulSebelum(kode: string): string | undefined {
  if (kode === 'pemberitahuan_phk') return 'pembuka';
  if (kode === 'keputusan_phk') return 'otoritas';
  if (kode === 'permohonan_cuti' || kode === 'persetujuan_cuti') return 'tujuan';
  if (kode === 'penetapan_upah' || kode === 'penyesuaian_upah') return 'nomor';
  return undefined;
}

export function layoutBagian(kode: string, bagian: DokumenBagian): LayoutBagian {
  if (kode === 'penetapan_upah' || kode === 'penyesuaian_upah') {
    if (bagian.id === 'kop' || bagian.tipe === 'header') return 'letterhead';
    if (bagian.tipe === 'signature' || bagian.id === 'tanda_tangan') return 'signature';
    if (['pembuka', 'otoritas', 'identitas', 'rincian', 'rincian_lama', 'rincian_baru', 'alasan'].includes(bagian.id)) {
      return 'identity';
    }
    return 'body';
  }
  if (kode === 'pkwt' || kode === 'pkwtt') {
    if (bagian.id === 'identitas') return 'opening';
    if (bagian.tipe === 'signature') return 'signature';
    return 'clause';
  }
  if (kode === 'peraturan_perusahaan') {
    if (bagian.id === 'identitas') return 'title_meta';
    if (bagian.tipe === 'signature') return 'signature';
    return 'clause';
  }
  if (kode.endsWith('_phk')) {
    if (bagian.id === 'kop' || bagian.tipe === 'header') return 'letterhead';
    if (bagian.tipe === 'signature' || bagian.id === 'tanda_tangan') return 'signature';
    if (KOMPENSASI_TABEL.has(bagian.id)) return 'compensation';
    if (['otoritas', 'identitas', 'tujuan'].includes(bagian.id)) return 'identity';
    return 'body';
  }
  if (bagian.id === 'kop') {
    return kode === 'permohonan_cuti' ? 'meta' : 'letterhead';
  }
  if (bagian.tipe === 'header') return 'letterhead';
  if (bagian.tipe === 'signature' || bagian.id === 'tanda_tangan') return 'signature';
  if (bagian.tipe === 'assessment' || bagian.id === 'hak') return 'verification';
  if (['identitas', 'otoritas', 'tujuan', 'rincian'].includes(bagian.id)) {
    return 'identity';
  }
  return 'body';
}

function pisahMeta(
  layout: LayoutBagian,
  teks: string,
): { meta?: string[]; teks: string } {
  if (layout !== 'opening' && layout !== 'title_meta') {
    return { teks };
  }
  const baris = teks
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean);
  if (layout === 'title_meta') {
    return { meta: baris, teks: '' };
  }
  if (baris.length > 1 && /^nomor\s*:/i.test(baris[0])) {
    return { meta: [baris[0]], teks: baris.slice(1).join('\n') };
  }
  return { teks };
}

export function buatModel(draf: DokumenResponse, kode: string): ModelDokumen {
  const bagianSumber = draf.bagian ?? [];
  const profil = profilDokumen(kode);
  const judulSebelumId = judulSebelum(kode);
  let nomor = 0;
  const bagian: BagianModel[] = bagianSumber.length
    ? bagianSumber.map((item) => {
        const layout = layoutBagian(kode, item);
        const isi = pisahMeta(layout, item.teks);
        if (layout === 'clause' && profil !== 'surat' && profil !== 'keputusan') {
          nomor += 1;
        }
        return {
          id: item.id,
          judul: item.judul,
          layout,
          teks: isi.teks.replace(/([.!?])\1+/g, '$1'),
          meta: isi.meta,
          nomor: layout === 'clause' ? nomor : undefined,
          referensi: item.referensi ?? [],
          terkunci: item.terkunci,
          alasanKunci: item.alasanKunci ?? undefined,
        };
      })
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
    profil,
    bagian,
    nilai: draf.nilai ?? {},
    referensi: draf.referensi ?? [],
    peringatan: draf.peringatan ?? [],
    disclaimer: DISCLAIMER_DOKUMEN,
    judulSebelumId,
    posisiTandaTangan: posisiTandaTangan(kode),
  };
}

export function serialisasiMarkdown(model: ModelDokumen): string {
  const baris: string[] = [`# ${model.judul.toLocaleUpperCase('id-ID')}`, ''];
  const verifikasi: BagianModel[] = [];
  for (const item of model.bagian) {
    if (item.layout === 'verification') {
      verifikasi.push(item);
      continue;
    }
    if (item.layout === 'title_meta' || item.layout === 'opening') {
      if (item.meta?.length) baris.push(...item.meta, '');
    }
    if (item.layout === 'clause') {
      baris.push(`**${item.nomor ?? 0}. ${item.judul}.** ${item.teks}`, '');
      continue;
    }
    if (!['letterhead', 'signature', 'identity', 'meta'].includes(item.layout)) {
      baris.push(`## ${item.judul}`, '');
    }
    if (item.teks) baris.push(item.teks, '');
  }
  if (verifikasi.length > 0) {
    baris.push('## Catatan verifikasi', '');
    for (const item of verifikasi) baris.push(item.teks, '');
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
  const tambah = (ref: DokumenReferensi) => {
    if (!ref.ditemukan) return;
    const pasal = (ref.pasal ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
    const kunci = pasal || ref.iri;
    if (!kunci || peta.has(kunci)) return;
    peta.set(kunci, ref);
  };
  for (const item of model.bagian) {
    for (const ref of item.referensi) tambah(ref);
  }
  for (const ref of model.referensi) tambah(ref);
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

export interface BlokTandaTangan {
  kiri: string[];
  kanan?: string[];
}

export function blokTandaTangan(
  teks: string,
  posisi: 'kiri' | 'kanan' | 'dua',
): BlokTandaTangan {
  const baris = teks.split('\n').map((item) => item.trim());
  if (posisi !== 'dua') return { kiri: baris };
  const pisah = baris.findIndex((item) => /^pekerja\s*,?$/i.test(item));
  if (pisah < 0) return { kiri: baris };
  const kiri = [...baris.slice(0, pisah)];
  while (kiri.length > 0 && !kiri[kiri.length - 1]) kiri.pop();
  return { kiri, kanan: baris.slice(pisah) };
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
