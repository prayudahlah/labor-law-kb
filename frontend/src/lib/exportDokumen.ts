import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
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
  blokTandaTangan,
  paragraf,
  referensiUnik,
  type BagianModel,
  type ModelDokumen,
} from './komposisiDokumen';
import { formatAngka, formatRupiah } from './text';

export const DISCLAIMER = 'Draf, bukan nasihat hukum.';
const FONT = 'Times New Roman';
const FONT_PDF = 'LiberationSerif';
const HANGING = 567;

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
  options: {
    size?: number;
    bold?: boolean;
    after?: number;
    before?: number;
    line?: number;
    keepNext?: boolean;
    keepLines?: boolean;
    center?: boolean;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    left?: number;
    hanging?: number;
    runs?: TextRun[];
  } = {},
) {
  return new Paragraph({
    alignment: options.center ? AlignmentType.CENTER : options.align,
    keepNext: options.keepNext,
    keepLines: options.keepLines ?? false,
    widowControl: true,
    indent:
      options.left || options.hanging
        ? { left: options.left, hanging: options.hanging }
        : undefined,
    spacing: {
      before: options.before ?? 0,
      after: options.after ?? 90,
      line: options.line ?? 276,
    },
    children: options.runs ?? [run(teks, { size: options.size, bold: options.bold })],
  });
}

function headingDocx(teks: string, level: 1 | 2 = 2, center = false) {
  return new Paragraph({
    heading: level === 1 ? HeadingLevel.HEADING_1 : HeadingLevel.HEADING_2,
    alignment: center ? AlignmentType.CENTER : undefined,
    keepNext: true,
    keepLines: true,
    spacing: { before: level === 1 ? 0 : 180, after: 80, line: 276 },
    children: [run(teks, { size: level === 1 ? 28 : 22, bold: true })],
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
                children: [paragrafDocx(item.label, { size: 20, after: 30 })],
              }),
              new TableCell({
                width: { size: 72, type: WidthType.PERCENTAGE },
                children: [paragrafDocx(item.value, { size: 20, after: 30 })],
              }),
            ],
          })
        : new TableRow({
            children: [
              new TableCell({
                columnSpan: 2,
                width: { size: 100, type: WidthType.PERCENTAGE },
                children: [paragrafDocx(item.value, { size: 20, after: 30 })],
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
          children: [paragrafDocx(teks, { size: 19, bold: true, after: 30 })],
        }),
    ),
  });
  const body = rows.map(
    (item) =>
      new TableRow({
        children: [
          new TableCell({ children: [paragrafDocx(item.label, { size: 19, bold: item.total, after: 30 })] }),
          new TableCell({
            children: [
              paragrafDocx(item.bulan === undefined ? '-' : formatAngka(item.bulan), {
                size: 19,
                bold: item.total,
                after: 30,
              }),
            ],
          }),
          new TableCell({
            children: [
              paragrafDocx(item.nominal === undefined ? '-' : formatRupiah(item.nominal), {
                size: 19,
                bold: item.total,
                after: 30,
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

function signatureLinesDocx(baris: string[], align?: (typeof AlignmentType)[keyof typeof AlignmentType]) {
  const hasil: Paragraph[] = [];
  baris.forEach((teks, index) => {
    const keepNext = index < baris.length - 1;
    if (!teks.trim()) {
      hasil.push(new Paragraph({ spacing: { after: 900 }, keepNext, children: [] }));
      return;
    }
    hasil.push(
      paragrafDocx(teks, {
        size: 21,
        after: 20,
        keepLines: true,
        keepNext,
        align,
      }),
    );
  });
  return hasil;
}

function signatureDocx(item: BagianModel, model: ModelDokumen): Array<Paragraph | Table> {
  const blok = blokTandaTangan(item.teks, model.posisiTandaTangan);
  if (blok.kanan) {
    const tanpaBatas = {
      top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    } as const;
    return [
      new Paragraph({ spacing: { before: 260 }, children: [] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: tanpaBatas,
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: signatureLinesDocx(blok.kiri),
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: signatureLinesDocx(blok.kanan),
              }),
            ],
          }),
        ],
      }),
    ];
  }
  const align = model.posisiTandaTangan === 'kanan' ? AlignmentType.RIGHT : AlignmentType.LEFT;
  return [
    new Paragraph({ spacing: { before: 260 }, children: [] }),
    ...signatureLinesDocx(blok.kiri, align),
  ];
}

function bodyDocx(item: BagianModel, model: ModelDokumen) {
  const hasil: Paragraph[] = [];
  for (const teks of paragraf(item.teks)) {
    hasil.push(
      paragrafDocx(teks, {
        size: 22,
        align:
          model.profil === 'kontrak' || model.profil === 'peraturan'
            ? AlignmentType.JUSTIFIED
            : AlignmentType.LEFT,
        after: 70,
      }),
    );
  }
  return hasil;
}

function clauseDocx(item: BagianModel): Paragraph[] {
  const isi = paragraf(item.teks);
  const hasil: Paragraph[] = [];
  const label = `${item.nomor ?? 0}. ${item.judul}.`;
  if (isi.length === 0) {
    return [
      paragrafDocx('', {
        align: AlignmentType.JUSTIFIED,
        left: HANGING,
        hanging: HANGING,
        after: 50,
        runs: [run(`${label} `, { size: 22, bold: true })],
      }),
    ];
  }
  hasil.push(
    paragrafDocx('', {
      align: AlignmentType.JUSTIFIED,
      left: HANGING,
      hanging: HANGING,
      after: 50,
      runs: [run(`${label} `, { size: 22, bold: true }), run(isi[0], { size: 22 })],
    }),
  );
  for (const teks of isi.slice(1)) {
    hasil.push(
      paragrafDocx(teks, {
        size: 22,
        align: AlignmentType.JUSTIFIED,
        left: HANGING,
        after: 50,
      }),
    );
  }
  return hasil;
}

function metaDocx(baris: string[], tebalPertama = false) {
  return baris.map((teks, index) =>
    paragrafDocx(teks, {
      size: tebalPertama && index === 0 ? 23 : 21,
      bold: tebalPertama && index === 0,
      center: true,
      after: 20,
    }),
  );
}

function blokDocx(model: ModelDokumen): Array<Paragraph | Table> {
  const hasil: Array<Paragraph | Table> = [];
  const anchorAda = model.bagian.some((item) => item.id === model.judulSebelumId);
  let judulDitambahkan = false;
  const judul = () => headingDocx(model.judul.toLocaleUpperCase('id-ID'), 1, true);

  if (!model.judulSebelumId || !anchorAda) {
    hasil.push(judul());
    judulDitambahkan = true;
  }

  for (const item of model.bagian) {
    if (!judulDitambahkan && item.id === model.judulSebelumId) {
      hasil.push(judul());
      judulDitambahkan = true;
    }
    if (item.layout === 'verification') continue;

    if (item.layout === 'letterhead') {
      const baris = item.teks.split('\n').map((x) => x.trim()).filter(Boolean);
      baris.forEach((teks, index) => {
        hasil.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: index === 0 ? 15 : 0 },
            children: [run(teks, { size: index === 0 ? 28 : 18, bold: index === 0 })],
          }),
        );
      });
      hasil.push(
        new Paragraph({
          spacing: { after: 220 },
          border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: '000000', space: 1 } },
        }),
      );
      continue;
    }
    if (item.layout === 'meta') {
      for (const teks of item.teks.split('\n').map((x) => x.trim()).filter(Boolean)) {
        hasil.push(paragrafDocx(teks, { size: 20, after: 20 }));
      }
      continue;
    }
    if (item.layout === 'title_meta') {
      hasil.push(...metaDocx(item.meta ?? [], true));
      continue;
    }
    if (item.layout === 'opening') {
      if (item.meta?.length) hasil.push(...metaDocx(item.meta));
      for (const teks of paragraf(item.teks)) {
        hasil.push(paragrafDocx(teks, { size: 22, align: AlignmentType.JUSTIFIED, after: 80 }));
      }
      continue;
    }
    if (item.layout === 'compensation') {
      const pertama = model.bagian.find((x) => x.layout === 'compensation');
      if (pertama?.id === item.id) hasil.push(tabelKompensasi(model));
      continue;
    }
    if (item.layout === 'signature') {
      hasil.push(...signatureDocx(item, model));
      continue;
    }
    if (item.layout === 'identity') {
      hasil.push(tabelIdentitas(item.teks));
      continue;
    }
    if (item.layout === 'clause') {
      hasil.push(...clauseDocx(item));
      continue;
    }
    hasil.push(...bodyDocx(item, model));
  }

  const verifikasi = model.bagian.filter((item) => item.layout === 'verification');
  if (verifikasi.length > 0) {
    hasil.push(headingDocx('Catatan verifikasi', 2));
    for (const item of verifikasi) {
      for (const teks of paragraf(item.teks)) {
        hasil.push(paragrafDocx(teks, { size: 17, after: 30 }));
      }
    }
    hasil.push(paragrafDocx('Catatan ini bukan bagian dari surat.', { size: 16, after: 70 }));
  }

  const refs = referensiUnik(model);
  if (refs.length > 0) {
    hasil.push(headingDocx('Lampiran: Daftar Rujukan Hukum', 2));
    const rapat = refs.length <= 8;
    refs.forEach((ref, index) => {
      hasil.push(
        paragrafDocx(ref.pasal ?? '', {
          size: 17,
          left: 220,
          hanging: 220,
          after: 20,
          keepNext: rapat && index < refs.length - 1,
          runs: [run('• ', { size: 17 }), run(ref.pasal ?? '', { size: 17 })],
        }),
      );
    });
    hasil.push(
      paragrafDocx('Lampiran ini bukan bagian dari surat atau perjanjian.', {
        size: 15,
        after: 70,
        keepNext: true,
      }),
    );
  }
  hasil.push(paragrafDocx(model.disclaimer, { size: 14, before: 40, after: 0 }));
  return hasil;
}

export async function buatDocxModel(model: ModelDokumen): Promise<Blob> {
  const dokumen = new Document({
    styles: {
      default: {
        document: {
          run: { font: FONT, size: 22, color: '000000' },
          paragraph: { spacing: { line: 276, after: 90 } },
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
          paragraph: { spacing: { before: 0, after: 120 }, keepNext: true },
        },
        {
          id: 'Heading2',
          name: 'Heading 2',
          basedOn: 'Normal',
          next: 'Normal',
          quickFormat: true,
          run: { font: FONT, size: 22, bold: true, color: '000000' },
          paragraph: { spacing: { before: 180, after: 80 }, keepNext: true },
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
      children.push(headingDocx(item.teks || judul, 1, true));
    } else if (item.tipe === 'heading') {
      children.push(headingDocx(item.teks, 2));
    } else if (item.tipe === 'bullet') {
      children.push(new Paragraph({ text: item.teks, bullet: { level: 0 }, spacing: { after: 60 } }));
    } else {
      children.push(paragrafDocx(item.teks, { size: 22 }));
    }
  }
  const dokumen = new Document({
    styles: {
      default: {
        document: {
          run: { font: FONT, size: 22, color: '000000' },
          paragraph: { spacing: { line: 276, after: 90 } },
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

function pdfBawah(layout: PdfLayout) {
  return layout.height - layout.margin;
}

function pdfPageBaru(layout: PdfLayout) {
  layout.doc.addPage();
  layout.y = layout.margin;
}

function pdfTinggiBaris(layout: PdfLayout, teks: string, size: number, maxWidth: number) {
  layout.doc.setFont(FONT_PDF, 'normal');
  layout.doc.setFontSize(size);
  return (layout.doc.splitTextToSize(pdfText(teks), maxWidth) as string[]).length;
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
    center?: boolean;
    right?: boolean;
    justify?: boolean;
    keepNext?: boolean;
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
  if (options.keepNext && tinggi < pdfBawah(layout) - layout.margin && layout.y + tinggi + line > pdfBawah(layout)) {
    pdfPageBaru(layout);
  } else if (tinggi <= pdfBawah(layout) - layout.margin && layout.y + tinggi > pdfBawah(layout)) {
    pdfPageBaru(layout);
  }
  for (let index = 0; index < baris.length; index += 1) {
    const item = baris[index];
    if (layout.y + line > pdfBawah(layout)) pdfPageBaru(layout);
    if (options.justify && index < baris.length - 1) {
      pdfBarisRata(layout, item, x, maxWidth, size, options.bold);
      layout.y += line;
      continue;
    }
    doc.setFont(FONT_PDF, options.bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.text(item, options.center ? layout.width / 2 : options.right ? x : x, layout.y, {
      align: options.center ? 'center' : options.right ? 'right' : 'left',
    });
    layout.y += line;
  }
  layout.y += options.after ?? 1.2;
}

function pdfBarisRata(
  layout: PdfLayout,
  baris: string,
  x: number,
  maxWidth: number,
  size: number,
  bold?: boolean,
) {
  const { doc } = layout;
  const kata = baris.split(/\s+/).filter(Boolean);
  if (kata.length < 2) {
    doc.setFont(FONT_PDF, bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.text(baris, x, layout.y);
    return;
  }
  doc.setFont(FONT_PDF, bold ? 'bold' : 'normal');
  doc.setFontSize(size);
  const lebarKata = kata.map((item) => doc.getTextWidth(item));
  const total = lebarKata.reduce((a, b) => a + b, 0);
  const spasi = doc.getTextWidth(' ');
  const gap = Math.min((maxWidth - total) / (kata.length - 1), spasi * 2.2);
  let posisi = x;
  kata.forEach((item, index) => {
    doc.text(item, posisi, layout.y);
    posisi += lebarKata[index] + gap;
  });
}

interface KataGaya {
  teks: string;
  bold: boolean;
}

function pdfKata(teks: string, bold: boolean): KataGaya[] {
  return teks
    .split(/\s+/)
    .filter(Boolean)
    .map((item) => ({ teks: item, bold }));
}

function pdfKlausul(layout: PdfLayout, item: BagianModel) {
  const { doc } = layout;
  const size = 11;
  const line = 5.1;
  const indent = 10;
  const contentWidth = layout.width - layout.margin * 2 - indent;
  const left = layout.margin + indent;
  const label = `${item.nomor ?? 0}. ${item.judul}. `;
  const isi = paragraf(item.teks);
  const kata = [...pdfKata(label, true), ...pdfKata(isi[0] ?? '', false)];
  doc.setFontSize(size);
  const spasi = doc.getTextWidth(' ');
  const lines: KataGaya[][] = [];
  let current: KataGaya[] = [];
  let lebar = 0;
  for (const k of kata) {
    doc.setFont(FONT_PDF, k.bold ? 'bold' : 'normal');
    const w = doc.getTextWidth(k.teks);
    const tambah = current.length ? spasi + w : w;
    if (current.length > 0 && lebar + tambah > contentWidth) {
      lines.push(current);
      current = [k];
      lebar = w;
    } else {
      current.push(k);
      lebar += tambah;
    }
  }
  if (current.length) lines.push(current);

  if (layout.y + line * Math.min(lines.length, 2) > pdfBawah(layout)) {
    pdfPageBaru(layout);
  }

  lines.forEach((baris, index) => {
    if (layout.y + line > pdfBawah(layout)) pdfPageBaru(layout);
    const terakhir = index === lines.length - 1;
    const kataBaris = baris.map((k) => k.teks);
    const lebarKata = baris.map((k) => {
      doc.setFont(FONT_PDF, k.bold ? 'bold' : 'normal');
      return doc.getTextWidth(k.teks);
    });
    const total = lebarKata.reduce((a, b) => a + b, 0);
    const gapDefault = spasi;
    const gap = !terakhir && baris.length > 1
      ? Math.min((contentWidth - total) / (baris.length - 1), spasi * 2.4)
      : gapDefault;
    let posisi = index === 0 ? layout.margin : left;
    baris.forEach((k, i) => {
      doc.setFont(FONT_PDF, k.bold ? 'bold' : 'normal');
      doc.setFontSize(size);
      doc.text(kataBaris[i], posisi, layout.y);
      posisi += lebarKata[i] + (i < baris.length - 1 ? gap : 0);
    });
    layout.y += line;
  });

  for (const teks of isi.slice(1)) {
    pdfParagraf(layout, teks, {
      size,
      line,
      x: left,
      maxWidth: contentWidth,
      justify: true,
      after: 0.8,
    });
  }
  layout.y += 0.7;
}

function pdfIdentitas(layout: PdfLayout, teks: string) {
  const rows = barisIdentitas(teks);
  const line = 5.2;
  const size = 11;
  const labelWidth = 40;
  const valueWidth = layout.width - layout.margin * 2 - labelWidth;
  const tinggiBaris = rows.map((item) => {
    if (!item.label) return pdfTinggiBaris(layout, item.value, size, layout.width - layout.margin * 2) * line;
    return Math.max(line, pdfTinggiBaris(layout, item.value, size, valueWidth) * line);
  });
  const total = tinggiBaris.reduce((a, b) => a + b, 0);
  if (total <= pdfBawah(layout) - layout.margin && layout.y + total > pdfBawah(layout)) {
    pdfPageBaru(layout);
  }
  rows.forEach((item, index) => {
    const tinggi = tinggiBaris[index];
    if (layout.y + tinggi > pdfBawah(layout)) pdfPageBaru(layout);
    if (!item.label) {
      pdfParagraf(layout, item.value, { size, after: 0 });
      return;
    }
    layout.doc.setFont(FONT_PDF, 'normal');
    layout.doc.setFontSize(size);
    layout.doc.text(item.label, layout.margin, layout.y);
    const nilai = layout.doc.splitTextToSize(pdfText(item.value), valueWidth) as string[];
    nilai.forEach((baris, i) => {
      layout.doc.text(baris, layout.margin + labelWidth, layout.y + i * line);
    });
    layout.y += tinggi;
  });
  layout.y += 1.2;
}

function pdfKompensasi(layout: PdfLayout, model: ModelDokumen) {
  const rows = barisKompensasi(model);
  if (!rows.length) return;
  const { doc } = layout;
  const line = 5.2;
  const tinggi = (rows.length + 1) * line + 2;
  if (layout.y + tinggi > pdfBawah(layout)) pdfPageBaru(layout);
  const x = [layout.margin, layout.margin + 92, layout.margin + 128];
  const kanan = layout.width - layout.margin;
  doc.setFont(FONT_PDF, 'bold');
  doc.setFontSize(10);
  doc.text('Komponen', x[0] + 2, layout.y + 4);
  doc.text('Bulan', x[1] + 2, layout.y + 4);
  doc.text('Nominal', x[2] + 2, layout.y + 4);
  layout.y += line;
  for (const row of rows) {
    if (layout.y + line > pdfBawah(layout)) pdfPageBaru(layout);
    doc.setFont(FONT_PDF, row.total ? 'bold' : 'normal');
    doc.text(pdfText(row.label), x[0] + 2, layout.y + 4);
    doc.text(row.bulan === undefined ? '-' : formatAngka(row.bulan), x[1] + 2, layout.y + 4);
    doc.text(row.nominal === undefined ? '-' : formatRupiah(row.nominal), kanan - 2, layout.y + 4, {
      align: 'right',
    });
    layout.y += line;
  }
  layout.y += 3;
}

function pdfTinggiTandaTangan(layout: PdfLayout, baris: string[], maxWidth: number) {
  const line = 5.5;
  return baris.reduce((total, item) => {
    if (!item.trim()) return total + 16;
    return total + pdfTinggiBaris(layout, item, 11, maxWidth) * line;
  }, 0);
}

function pdfTandaTangan(layout: PdfLayout, item: BagianModel, model: ModelDokumen) {
  const blok = blokTandaTangan(item.teks, model.posisiTandaTangan);
  const line = 5.5;
  const gap = 8;
  const half = model.posisiTandaTangan === 'dua'
    ? (layout.width - layout.margin * 2 - gap) / 2
    : (layout.width - layout.margin * 2) * 0.58;
  const tinggi = blok.kanan
    ? Math.max(
        pdfTinggiTandaTangan(layout, blok.kiri, half),
        pdfTinggiTandaTangan(layout, blok.kanan, half),
      )
    : pdfTinggiTandaTangan(layout, blok.kiri, half);
  if (layout.y + tinggi + 8 > pdfBawah(layout)) pdfPageBaru(layout);

  const gambar = (baris: string[], x: number, maxWidth: number, kanan = false) => {
    for (const teks of baris) {
      if (!teks.trim()) {
        layout.y += 16;
        continue;
      }
      layout.doc.setFont(FONT_PDF, 'normal');
      layout.doc.setFontSize(11);
      const isi = layout.doc.splitTextToSize(pdfText(teks), maxWidth) as string[];
      for (const barisTeks of isi) {
        if (layout.y + line > pdfBawah(layout)) pdfPageBaru(layout);
        layout.doc.text(barisTeks, kanan ? x + maxWidth : x, layout.y, {
          align: kanan ? 'right' : 'left',
        });
        layout.y += line;
      }
    }
  };

  if (blok.kanan) {
    const yAwal = layout.y;
    gambar(blok.kiri, layout.margin, half);
    const yKiri = layout.y;
    layout.y = yAwal;
    gambar(blok.kanan, layout.margin + half + gap, half);
    layout.y = Math.max(yKiri, layout.y);
  } else if (model.posisiTandaTangan === 'kanan') {
    gambar(blok.kiri, layout.width - layout.margin - half, half, true);
  } else {
    gambar(blok.kiri, layout.margin, half);
  }
  layout.y += 2;
}

function pdfLampiran(layout: PdfLayout, model: ModelDokumen) {
  const refs = referensiUnik(model);
  if (!refs.length) return;
  const line = 4.4;
  const tinggi =
    6 +
    refs.reduce((total, ref) => total + pdfTinggiBaris(layout, ref.pasal ?? '', 9, layout.width - layout.margin * 2 - 4) * line, 0) +
    5 +
    5;
  if (layout.y + tinggi > pdfBawah(layout)) pdfPageBaru(layout);
  pdfParagraf(layout, 'Lampiran: Daftar Rujukan Hukum', {
    size: 10.5,
    bold: true,
    after: 1,
    keepNext: true,
  });
  for (const ref of refs) {
    pdfParagraf(layout, `• ${ref.pasal ?? ''}`, { size: 9, line, after: 0.2 });
  }
  pdfParagraf(layout, 'Lampiran ini bukan bagian dari surat atau perjanjian.', {
    size: 8,
    after: 0,
  });
}

function pdfVerifikasi(layout: PdfLayout, model: ModelDokumen) {
  const verifikasi = model.bagian.filter((item) => item.layout === 'verification');
  if (!verifikasi.length) return;
  const line = 4.4;
  const isi = verifikasi.flatMap((item) => item.teks.split('\n').filter(Boolean));
  const tinggi = 6 + isi.length * line + 4;
  if (layout.y + tinggi > pdfBawah(layout)) pdfPageBaru(layout);
  pdfParagraf(layout, 'Catatan verifikasi', {
    size: 9,
    bold: true,
    after: 1,
    keepNext: true,
  });
  for (const teks of isi) {
    pdfParagraf(layout, teks, { size: 8.5, line, after: 0.2 });
  }
  pdfParagraf(layout, 'Catatan ini bukan bagian dari surat.', { size: 8, after: 0 });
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
  const anchorAda = model.bagian.some((item) => item.id === model.judulSebelumId);
  let judulDitambahkan = false;
  const judul = () =>
    pdfParagraf(layout, model.judul.toLocaleUpperCase('id-ID'), {
      size: 14,
      bold: true,
      center: true,
      line: 7,
      after: 3,
    });

  if (!model.judulSebelumId || !anchorAda) {
    judul();
    judulDitambahkan = true;
  }

  for (const item of model.bagian) {
    if (!judulDitambahkan && item.id === model.judulSebelumId) {
      judul();
      judulDitambahkan = true;
    }
    if (item.layout === 'verification') continue;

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
      layout.y += 7;
      continue;
    }
    if (item.layout === 'meta') {
      for (const teks of item.teks.split('\n').map((x) => x.trim()).filter(Boolean)) {
        pdfParagraf(layout, teks, { size: 9.5, line: 4.6, after: 0.2 });
      }
      layout.y += 1.5;
      continue;
    }
    if (item.layout === 'title_meta') {
      (item.meta ?? []).forEach((teks, index) => {
        pdfParagraf(layout, teks, {
          size: index === 0 ? 11.5 : 10.5,
          bold: index === 0,
          center: true,
          line: 5,
          after: 0.5,
        });
      });
      layout.y += 1;
      continue;
    }
    if (item.layout === 'opening') {
      (item.meta ?? []).forEach((teks) => {
        pdfParagraf(layout, teks, { size: 10.5, center: true, line: 5, after: 0.5 });
      });
      for (const teks of paragraf(item.teks)) {
        pdfParagraf(layout, teks, { size: 11, justify: true, after: 1.5 });
      }
      continue;
    }
    if (item.layout === 'compensation') {
      const pertama = model.bagian.find((x) => x.layout === 'compensation');
      if (pertama?.id === item.id) pdfKompensasi(layout, model);
      continue;
    }
    if (item.layout === 'signature') {
      pdfTandaTangan(layout, item, model);
      continue;
    }
    if (item.layout === 'identity') {
      pdfIdentitas(layout, item.teks);
      continue;
    }
    if (item.layout === 'clause') {
      pdfKlausul(layout, item);
      continue;
    }
    for (const teks of paragraf(item.teks)) {
      pdfParagraf(layout, teks, {
        size: 11,
        justify: model.profil === 'kontrak' || model.profil === 'peraturan',
      });
    }
  }

  pdfVerifikasi(layout, model);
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
