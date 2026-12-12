import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  PageBreak,
  PageNumber,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { jsPDF } from 'jspdf';

import {
  barisIdentitas,
  barisKompensasi,
  paragraf,
  referensiUnik,
  type ModelDokumen,
} from './komposisiDokumen';
import { formatAngka, formatRupiah } from './text';

export const DISCLAIMER = 'Draf, bukan nasihat hukum.';
const FONT = 'Times New Roman';
const FONT_PDF = 'LiberationSerif';

type Blok =
  | { tipe: 'title'; teks: string }
  | { tipe: 'heading'; teks: string }
  | { tipe: 'paragraph'; teks: string }
  | { tipe: 'bullet'; teks: string }
  | { tipe: 'numbered'; teks: string };

/** Menambahkan disclaimer sekali saja, tanpa menduplikasi yang sudah ada. */
export function denganDisclaimer(teks: string): string {
  const isi = teks.trim();
  const baris = isi.split('\n').map((item) => item.trim());
  if (baris.includes(DISCLAIMER)) return isi;
  return `${isi}\n\n${DISCLAIMER}`;
}

/** Parser Markdown terbatas untuk fallback dokumen manual. */
export function parseDokumen(teks: string): Blok[] {
  const hasil: Blok[] = [];
  for (const mentah of teks.split('\n')) {
    const baris = mentah.trim();
    if (!baris || baris === '---') continue;
    const heading = /^(#{1,6})\s+(.+)$/.exec(baris);
    if (heading) {
      hasil.push({
        tipe: heading[1].length === 1 ? 'title' : 'heading',
        teks: heading[2].trim(),
      });
      continue;
    }
    if (/^[-*]\s+/.test(baris)) {
      hasil.push({ tipe: 'bullet', teks: baris.replace(/^[-*]\s+/, '') });
      continue;
    }
    if (/^\d+[.)]\s+/.test(baris)) {
      hasil.push({ tipe: 'numbered', teks: baris });
      continue;
    }
    hasil.push({ tipe: 'paragraph', teks: baris });
  }
  return hasil;
}

function run(teks: string, options: { size?: number; bold?: boolean; color?: string } = {}) {
  return new TextRun({
    text: teks,
    font: FONT,
    size: options.size ?? 22,
    bold: options.bold,
    color: options.color ?? '000000',
  });
}

function paragrafDocx(
  teks: string,
  options: { size?: number; bold?: boolean; after?: number; before?: number; keep?: boolean; center?: boolean } = {},
) {
  return new Paragraph({
    alignment: options.center ? AlignmentType.CENTER : undefined,
    keepNext: options.keep,
    keepLines: true,
    widowControl: true,
    spacing: {
      before: options.before ?? 0,
      after: options.after ?? 120,
      line: 276,
    },
    children: [run(teks, { size: options.size, bold: options.bold })],
  });
}

function headingDocx(teks: string, level: 1 | 2 = 2, center = false) {
  return new Paragraph({
    heading: level === 1 ? HeadingLevel.HEADING_1 : HeadingLevel.HEADING_2,
    alignment: center ? AlignmentType.CENTER : undefined,
    keepNext: true,
    keepLines: true,
    spacing: { before: level === 1 ? 0 : 220, after: 120 },
    children: [run(teks, { size: level === 1 ? 28 : 23, bold: true })],
  });
}

function tabelIdentitas(teks: string): Table {
  const rows = barisIdentitas(teks);
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    },
    rows: rows.map((item) =>
      item.label
        ? new TableRow({
            children: [
              new TableCell({
                width: { size: 28, type: WidthType.PERCENTAGE },
                children: [paragrafDocx(item.label, { size: 20, after: 40 })],
              }),
              new TableCell({
                width: { size: 72, type: WidthType.PERCENTAGE },
                children: [paragrafDocx(item.value, { size: 20, after: 40 })],
              }),
            ],
          })
        : new TableRow({
            children: [
              new TableCell({
                columnSpan: 2,
                width: { size: 100, type: WidthType.PERCENTAGE },
                children: [paragrafDocx(item.value, { size: 20, after: 40 })],
              }),
            ],
          }),
    ),
  });
}

function tabelKompensasi(model: ModelDokumen): Table {
  const rows = barisKompensasi(model);
  const header = new TableRow({
    children: ['Komponen', 'Bulan', 'Nominal'].map(
      (teks, index) =>
        new TableCell({
          width: { size: index === 0 ? 46 : index === 1 ? 16 : 38, type: WidthType.PERCENTAGE },
          children: [paragrafDocx(teks, { size: 19, bold: true, after: 40 })],
        }),
    ),
  });
  const body = rows.map(
    (item) =>
      new TableRow({
        children: [
          new TableCell({ children: [paragrafDocx(item.label, { size: 19, bold: item.total, after: 40 })] }),
          new TableCell({
            children: [
              paragrafDocx(item.bulan === undefined ? '-' : formatAngka(item.bulan), {
                size: 19,
                bold: item.total,
                after: 40,
              }),
            ],
          }),
          new TableCell({
            children: [
              paragrafDocx(item.nominal === undefined ? '-' : formatRupiah(item.nominal), {
                size: 19,
                bold: item.total,
                after: 40,
              }),
            ],
          }),
        ],
      }),
  );
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
      left: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
      right: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: '000000' },
      insideVertical: { style: BorderStyle.SINGLE, size: 2, color: '000000' },
    },
    rows: [header, ...body],
  });
}

function blokDocx(model: ModelDokumen): Array<Paragraph | Table> {
  const hasil: Array<Paragraph | Table> = [];
  let judulDitambahkan = false;
  for (const item of model.bagian) {
    if (!judulDitambahkan && item.layout !== 'letterhead' && item.layout !== 'meta') {
      hasil.push(headingDocx(model.judul, 1, true));
      judulDitambahkan = true;
    }
    if (item.layout === 'letterhead') {
      const baris = item.teks.split('\n').map((x) => x.trim()).filter(Boolean);
      baris.forEach((teks, index) => {
        hasil.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: index === 0 ? 20 : 0 },
            children: [run(teks, { size: index === 0 ? 28 : 18, bold: index === 0 })],
          }),
        );
      });
      hasil.push(
        new Paragraph({
          spacing: { after: 180 },
          border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: '000000', space: 1 } },
        }),
      );
      continue;
    }
    if (item.layout === 'meta') {
      for (const teks of item.teks.split('\n').map((x) => x.trim()).filter(Boolean)) {
        hasil.push(paragrafDocx(teks, { size: 20, after: 40 }));
      }
      continue;
    }
    if (item.layout === 'compensation') {
      const pertama = model.bagian.find((x) => x.layout === 'compensation');
      if (pertama?.id === item.id) {
        hasil.push(tabelKompensasi(model));
        hasil.push(
          paragrafDocx(
            'Total UP + UPMK tidak termasuk UPH, uang pisah, dan kewajiban lain yang belum dihitung.',
            { size: 17, after: 160 },
          ),
        );
      }
      continue;
    }
    if (item.layout === 'signature') {
      hasil.push(new Paragraph({ spacing: { before: 460 }, children: [] }));
      const baris = item.teks.split('\n');
      baris.forEach((teks, index) => {
        if (!teks.trim()) {
          hasil.push(new Paragraph({ spacing: { after: 220 }, children: [] }));
          return;
        }
        hasil.push(
          new Paragraph({
            keepNext: index < baris.length - 1,
            keepLines: true,
            spacing: { after: 60, line: 300 },
            children: [run(teks, { size: 22 })],
          }),
        );
      });
      continue;
    }
    if (item.layout === 'assessment') {
      hasil.push(headingDocx('Hasil pemeriksaan', 2));
      for (const teks of paragraf(item.teks)) {
        hasil.push(paragrafDocx(teks, { size: 20 }));
      }
      continue;
    }
    if (item.layout === 'identity') {
      hasil.push(tabelIdentitas(item.teks));
      continue;
    }
    if (item.layout === 'clause') {
      hasil.push(headingDocx(item.judul, 2));
      for (const teks of paragraf(item.teks)) {
        hasil.push(paragrafDocx(teks, { size: 22 }));
      }
      continue;
    }
    for (const teks of paragraf(item.teks)) {
      hasil.push(paragrafDocx(teks, { size: 22 }));
    }
  }

  const refs = referensiUnik(model);
  if (refs.length > 0) {
    hasil.push(new Paragraph({ children: [new PageBreak()] }));
    hasil.push(headingDocx('Lampiran: Daftar Rujukan Hukum', 2));
    for (const ref of refs) {
      hasil.push(paragrafDocx(`• ${ref.pasal ?? ''}`, { size: 18, after: 40 }));
    }
    hasil.push(paragrafDocx('Lampiran ini bukan bagian dari surat atau perjanjian.', { size: 16, after: 100 }));
  }
  hasil.push(paragrafDocx(model.disclaimer, { size: 16, before: 160, after: 0 }));
  return hasil;
}

export async function buatDocxModel(model: ModelDokumen): Promise<Blob> {
  const dokumen = new Document({
    styles: {
      default: {
        document: {
          run: { font: FONT, size: 22, color: '000000' },
          paragraph: { spacing: { line: 276, after: 120 } },
        },
      },
      paragraphStyles: [
        {
          id: 'Heading1',
          name: 'Heading 1',
          basedOn: 'Normal',
          next: 'Normal',
          quickFormat: true,
          run: { font: FONT, size: 28, bold: true, color: '000000' },
          paragraph: { spacing: { before: 0, after: 160 }, keepNext: true },
        },
        {
          id: 'Heading2',
          name: 'Heading 2',
          basedOn: 'Normal',
          next: 'Normal',
          quickFormat: true,
          run: { font: FONT, size: 23, bold: true, color: '000000' },
          paragraph: { spacing: { before: 220, after: 100 }, keepNext: true },
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1417, right: 1417, bottom: 1417, left: 1417 },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: 'Halaman ', font: FONT, size: 16, color: '555555' }),
                  new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 16, color: '555555' }),
                  new TextRun({ text: ' dari ', font: FONT, size: 16, color: '555555' }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT, size: 16, color: '555555' }),
                ],
              }),
            ],
          }),
        },
        children: blokDocx(model),
      },
    ],
  });
  return Packer.toBlob(dokumen);
}

/** Fallback DOCX untuk dokumen manual. */
export async function buatDocx(teks: string, judul: string): Promise<Blob> {
  const isi = denganDisclaimer(teks);
  const children: Paragraph[] = [];
  for (const item of parseDokumen(isi)) {
    if (item.tipe === 'title') {
      children.push(headingDocx(item.teks || judul, 1));
    } else if (item.tipe === 'heading') {
      children.push(headingDocx(item.teks, 2));
    } else if (item.tipe === 'bullet') {
      children.push(new Paragraph({ text: item.teks, bullet: { level: 0 }, spacing: { after: 80 } }));
    } else {
      children.push(paragrafDocx(item.teks, { size: 22 }));
    }
  }
  const dokumen = new Document({
    styles: {
      default: {
        document: {
          run: { font: FONT, size: 22, color: '000000' },
          paragraph: { spacing: { line: 276, after: 120 } },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1417, right: 1417, bottom: 1417, left: 1417 },
          },
        },
        children,
      },
    ],
  });
  return Packer.toBlob(dokumen);
}

let pdfFonts: { regular: string; bold: string } | null = null;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function muatFontPdf(): Promise<{ regular: string; bold: string }> {
  if (pdfFonts) return pdfFonts;
  const regularUrl = new URL('../assets/fonts/LiberationSerif-Regular.ttf', import.meta.url).href;
  const boldUrl = new URL('../assets/fonts/LiberationSerif-Bold.ttf', import.meta.url).href;
  const [regular, bold] = await Promise.all([
    fetch(regularUrl).then((r) => r.arrayBuffer()),
    fetch(boldUrl).then((r) => r.arrayBuffer()),
  ]);
  pdfFonts = {
    regular: bytesToBase64(new Uint8Array(regular)),
    bold: bytesToBase64(new Uint8Array(bold)),
  };
  return pdfFonts;
}

function pdfText(teks: string): string {
  return teks.replace(/\u00a0/g, ' ').replace(/\r/g, '');
}

interface PdfLayout {
  doc: jsPDF;
  y: number;
  margin: number;
  width: number;
  height: number;
}

function pdfPageBaru(layout: PdfLayout) {
  layout.doc.addPage();
  layout.y = layout.margin;
}

function pdfParagraf(
  layout: PdfLayout,
  teks: string,
  options: {
    size?: number;
    bold?: boolean;
    line?: number;
    after?: number;
    x?: number;
    maxWidth?: number;
    keep?: boolean;
    center?: boolean;
  } = {},
) {
  const { doc } = layout;
  const size = options.size ?? 11;
  const line = options.line ?? 5.2;
  const x = options.x ?? layout.margin;
  const maxWidth = options.maxWidth ?? layout.width - layout.margin * 2;
  doc.setFont(FONT_PDF, options.bold ? 'bold' : 'normal');
  doc.setFontSize(size);
  const baris = doc.splitTextToSize(pdfText(teks), maxWidth) as string[];
  const tinggi = baris.length * line;
  const tinggiHalaman = layout.height - layout.margin * 2;
  if (tinggi <= tinggiHalaman && layout.y + tinggi > layout.height - layout.margin) {
    pdfPageBaru(layout);
  }
  for (const item of baris) {
    if (layout.y + line > layout.height - layout.margin) pdfPageBaru(layout);
    doc.text(item, options.center ? layout.width / 2 : x, layout.y, {
      align: options.center ? 'center' : 'left',
    });
    layout.y += line;
  }
  layout.y += options.after ?? 1.2;
}

function pdfIdentitas(layout: PdfLayout, teks: string) {
  const rows = barisIdentitas(teks);
  const line = 5.2;
  const height = rows.length * line;
  if (layout.y + height > layout.height - layout.margin) pdfPageBaru(layout);
  for (const item of rows) {
    if (!item.label) {
      pdfParagraf(layout, item.value, { size: 11, after: 0 });
      continue;
    }
    layout.doc.setFont(FONT_PDF, 'normal');
    layout.doc.setFontSize(11);
    layout.doc.text(item.label, layout.margin, layout.y);
    const nilai = layout.doc.splitTextToSize(pdfText(item.value), layout.width - layout.margin * 2 - 45) as string[];
    nilai.forEach((baris, index) => {
      layout.doc.text(baris, layout.margin + 42, layout.y + index * line);
    });
    layout.y += Math.max(line, nilai.length * line);
  }
  layout.y += 1.2;
}

function pdfKompensasi(layout: PdfLayout, model: ModelDokumen) {
  const rows = barisKompensasi(model);
  if (!rows.length) return;
  const { doc } = layout;
  const line = 5.2;
  const tinggi = (rows.length + 1) * line + 2;
  if (layout.y + tinggi > layout.height - layout.margin) pdfPageBaru(layout);
  const x = [layout.margin, layout.margin + 92, layout.margin + 128];
  const kanan = layout.width - layout.margin;
  doc.setFont(FONT_PDF, 'bold');
  doc.setFontSize(10);
  doc.text('Komponen', x[0] + 2, layout.y + 4);
  doc.text('Bulan', x[1] + 2, layout.y + 4);
  doc.text('Nominal', x[2] + 2, layout.y + 4);
  layout.y += line;
  doc.setFont(FONT_PDF, 'normal');
  for (const row of rows) {
    if (layout.y + line > layout.height - layout.margin) pdfPageBaru(layout);
    doc.setFont(FONT_PDF, row.total ? 'bold' : 'normal');
    doc.text(pdfText(row.label), x[0] + 2, layout.y + 4);
    doc.text(row.bulan === undefined ? '-' : formatAngka(row.bulan), x[1] + 2, layout.y + 4);
    doc.text(row.nominal === undefined ? '-' : formatRupiah(row.nominal), kanan - 2, layout.y + 4, {
      align: 'right',
    });
    layout.y += line;
  }
  doc.setFont(FONT_PDF, 'normal');
  doc.setFontSize(8.5);
  layout.y += 2;
  pdfParagraf(
    layout,
    'Total UP + UPMK tidak termasuk UPH, uang pisah, dan kewajiban lain yang belum dihitung.',
    { size: 8.5, after: 2 },
  );
}

function pdfSignature(layout: PdfLayout, teks: string) {
  const baris = teks.split('\n');
  const line = 5.5;
  const tinggi = baris.reduce((total, item) => total + (item.trim() ? line : 16), 0);
  if (layout.y + tinggi + 8 > layout.height - layout.margin) pdfPageBaru(layout);
  for (const item of baris) {
    if (!item.trim()) {
      layout.y += 16;
      continue;
    }
    pdfParagraf(layout, item, { size: 11, line, after: 0 });
  }
  layout.y += 2;
}

function pdfLampiran(layout: PdfLayout, model: ModelDokumen) {
  const refs = referensiUnik(model);
  if (!refs.length) return;
  pdfPageBaru(layout);
  pdfParagraf(layout, 'Lampiran: Daftar Rujukan Hukum', {
    size: 10.5,
    bold: true,
    after: 2,
  });
  for (const ref of refs) {
    pdfParagraf(layout, `• ${ref.pasal ?? ''}`, { size: 9, line: 4.5, after: 0.5 });
  }
  pdfParagraf(layout, 'Lampiran ini bukan bagian dari surat atau perjanjian.', {
    size: 8,
    after: 0,
  });
}

function pdfFooter(layout: PdfLayout) {
  const total = layout.doc.getNumberOfPages();
  for (let i = 1; i <= total; i += 1) {
    layout.doc.setPage(i);
    layout.doc.setFont(FONT_PDF, 'normal');
    layout.doc.setFontSize(8);
    layout.doc.setTextColor(90, 90, 90);
    layout.doc.text(`Halaman ${i} dari ${total}`, layout.width - layout.margin, layout.height - 10, {
      align: 'right',
    });
    layout.doc.setTextColor(0, 0, 0);
  }
}

export async function buatPdfModel(model: ModelDokumen): Promise<Blob> {
  const fonts = await muatFontPdf();
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  doc.addFileToVFS('LiberationSerif-Regular.ttf', fonts.regular);
  doc.addFileToVFS('LiberationSerif-Bold.ttf', fonts.bold);
  doc.addFont('LiberationSerif-Regular.ttf', FONT_PDF, 'normal');
  doc.addFont('LiberationSerif-Bold.ttf', FONT_PDF, 'bold');
  doc.setFont(FONT_PDF, 'normal');
  doc.setTextColor(0, 0, 0);

  const layout: PdfLayout = { doc, y: 25, margin: 25, width: 210, height: 297 };
  let judulDitambahkan = false;

  for (const item of model.bagian) {
    if (!judulDitambahkan && item.layout !== 'letterhead' && item.layout !== 'meta') {
      pdfParagraf(layout, model.judul, {
        size: 14,
        bold: true,
        center: true,
        line: 7,
        after: 3,
      });
      judulDitambahkan = true;
    }
    if (item.layout === 'letterhead') {
      const baris = item.teks.split('\n').map((x) => x.trim()).filter(Boolean);
      baris.forEach((teks, index) => {
        pdfParagraf(layout, teks, {
          size: index === 0 ? 14 : 9.5,
          bold: index === 0,
          line: index === 0 ? 7 : 4.5,
          after: 0,
          center: true,
        });
      });
      layout.y += 2;
      doc.setDrawColor(0, 0, 0);
      doc.line(layout.margin, layout.y, layout.width - layout.margin, layout.y);
      layout.y += 4;
      continue;
    }
    if (item.layout === 'meta') {
      for (const teks of item.teks.split('\n').map((x) => x.trim()).filter(Boolean)) {
        pdfParagraf(layout, teks, { size: 9.5, line: 4.6, after: 0.2 });
      }
      layout.y += 1.5;
      continue;
    }
    if (item.layout === 'compensation') {
      const pertama = model.bagian.find((x) => x.layout === 'compensation');
      if (pertama?.id === item.id) pdfKompensasi(layout, model);
      continue;
    }
    if (item.layout === 'signature') {
      pdfSignature(layout, item.teks);
      continue;
    }
    if (item.layout === 'assessment') {
      pdfParagraf(layout, 'Hasil pemeriksaan', { size: 10.5, bold: true, after: 1 });
      for (const teks of paragraf(item.teks)) {
        pdfParagraf(layout, teks, { size: 10.5 });
      }
      continue;
    }
    if (item.layout === 'identity') {
      pdfIdentitas(layout, item.teks);
      continue;
    }
    if (item.layout === 'clause') {
      pdfParagraf(layout, item.judul, { size: 11.5, bold: true, after: 1.5 });
      for (const teks of paragraf(item.teks)) {
        pdfParagraf(layout, teks, { size: 11 });
      }
      continue;
    }
    for (const teks of paragraf(item.teks)) {
      pdfParagraf(layout, teks, { size: 11 });
    }
  }

  pdfLampiran(layout, model);
  pdfParagraf(layout, model.disclaimer, { size: 8, line: 4, after: 0 });
  pdfFooter(layout);
  return doc.output('blob');
}

/** Fallback PDF untuk dokumen manual. */
export async function buatPdf(teks: string, judul: string): Promise<Blob> {
  const fonts = await muatFontPdf();
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  doc.addFileToVFS('LiberationSerif-Regular.ttf', fonts.regular);
  doc.addFileToVFS('LiberationSerif-Bold.ttf', fonts.bold);
  doc.addFont('LiberationSerif-Regular.ttf', FONT_PDF, 'normal');
  doc.addFont('LiberationSerif-Bold.ttf', FONT_PDF, 'bold');
  doc.setFont(FONT_PDF, 'normal');
  doc.setTextColor(0, 0, 0);
  const layout: PdfLayout = { doc, y: 25, margin: 25, width: 210, height: 297 };
  for (const item of parseDokumen(denganDisclaimer(teks))) {
    if (item.tipe === 'title') {
      pdfParagraf(layout, item.teks || judul, { size: 14, bold: true, center: true, after: 3 });
    } else if (item.tipe === 'heading') {
      pdfParagraf(layout, item.teks, { size: 11.5, bold: true, after: 1.5 });
    } else if (item.tipe === 'bullet') {
      pdfParagraf(layout, `• ${item.teks}`, { size: 11, x: layout.margin + 3, maxWidth: layout.width - layout.margin * 2 - 3 });
    } else {
      pdfParagraf(layout, item.teks, { size: 11 });
    }
  }
  pdfFooter(layout);
  return doc.output('blob');
}

export function unduhBlob(blob: Blob, nama: string): void {
  const url = URL.createObjectURL(blob);
  const tautan = document.createElement('a');
  tautan.href = url;
  tautan.download = nama;
  document.body.appendChild(tautan);
  tautan.click();
  tautan.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
