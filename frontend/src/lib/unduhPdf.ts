import { jsPDF } from 'jspdf';

import type { TemplateDef } from './dokumenTemplate';

const LEBAR_A4 = 210;
const TINGGI_A4 = 297;
const MARGIN = 20;
const LEBAR_ISI = LEBAR_A4 - MARGIN * 2;
const BATAS_BAWAH = TINGGI_A4 - MARGIN;
const TINGGI_BARIS = 6.2;

/** Font standar PDF tidak memuat sebagian simbol; ganti dengan padanan ASCII. */
const bersihkan = (teks: string): string =>
  teks
    .replace(/→/g, '->')
    .replace(/[—–]/g, '-')
    .replace(/×/g, 'x')
    .replace(/•/g, '-')
    .replace(/…/g, '...')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");

const slug = (teks: string): string =>
  teks
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export function namaBerkasPdf(def: TemplateDef, fakta: Record<string, string>): string {
  const nama = (
    fakta.nama_pekerja ||
    fakta.nama_pemohon ||
    fakta.nama_perusahaan ||
    ''
  ).trim();
  const dasar = [def.kode.replace(/_/g, ' '), nama].filter(Boolean).join(' ');
  return `${slug(dasar) || 'dokumen'}.pdf`;
}

/**
 * Unduh surat sebagai PDF A4 (teks asli, bukan gambar).
 *
 * Kop dan judul dibuat center; lampiran dimulai di halaman baru.
 */
export function buatPdfSurat(teks: string, def: TemplateDef): Blob {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const baris = bersihkan(teks).split('\n');

  const kop = def.kopBaris > 0 ? baris.slice(0, def.kopBaris) : [];
  let sisa = baris.slice(def.kopBaris);
  while (sisa.length > 0 && sisa[0].trim() === '') sisa = sisa.slice(1);
  const judul = sisa.slice(0, def.judulBaris);
  const badan = sisa.slice(def.judulBaris);
  const indeksLampiran = badan.findIndex((item) => item.trim().startsWith('LAMPIRAN'));
  const isiBadan = indeksLampiran >= 0 ? badan.slice(0, indeksLampiran) : badan;
  const lampiran = indeksLampiran >= 0 ? badan.slice(indeksLampiran) : [];

  let y = MARGIN;

  const tulis = (
    isi: string,
    opsi: { align?: 'left' | 'center'; bold?: boolean; size?: number },
  ) => {
    doc.setFont('times', opsi.bold ? 'bold' : 'normal');
    doc.setFontSize(opsi.size ?? 12);
    for (const potong of doc.splitTextToSize(isi, LEBAR_ISI) as string[]) {
      if (y + TINGGI_BARIS > BATAS_BAWAH) {
        doc.addPage();
        y = MARGIN;
      }
      doc.text(potong, opsi.align === 'center' ? LEBAR_A4 / 2 : MARGIN, y, {
        align: opsi.align ?? 'left',
      });
      y += TINGGI_BARIS;
    }
  };

  if (kop.length > 0) {
    let pertama = true;
    for (const item of kop) {
      if (!item.trim()) continue;
      tulis(item, {
        align: 'center',
        bold: pertama,
        size: pertama ? 14 : 11,
      });
      pertama = false;
    }
    y += 2;
    doc.setDrawColor(0);
    doc.setLineWidth(0.4);
    doc.line(MARGIN, y, LEBAR_A4 - MARGIN, y);
    y += 6;
  }

  judul.forEach((item, index) => {
    if (!item.trim()) {
      y += 3;
      return;
    }
    tulis(item, {
      align: 'center',
      bold: index === 0,
      size: index === 0 ? 13 : 11,
    });
  });
  y += 3;

  for (const item of isiBadan) {
    if (!item.trim()) {
      y += 3;
      continue;
    }
    tulis(item, {});
  }

  if (lampiran.length > 0) {
    doc.addPage();
    y = MARGIN;
    for (const item of lampiran) {
      if (!item.trim()) {
        y += 3;
        continue;
      }
      const kepala = item.trim().startsWith('LAMPIRAN');
      tulis(item, { bold: kepala, size: kepala ? 12 : 11 });
    }
  }

  return doc.output('blob');
}
