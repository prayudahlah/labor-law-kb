import {
  AlignmentType,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';
import { jsPDF } from 'jspdf';

export const DISCLAIMER = 'Draf, bukan nasihat hukum.';

type Blok =
  | { tipe: 'title'; teks: string }
  | { tipe: 'heading'; teks: string }
  | { tipe: 'paragraph'; teks: string }
  | { tipe: 'bullet'; teks: string }
  | { tipe: 'numbered'; teks: string };

/** Menambahkan disclaimer sekali saja, tanpa menduplikasi yang sudah ada. */
export function denganDisclaimer(teks: string): string {
  const isi = teks.trim();
  if (/bukan nasihat hukum/i.test(isi)) return isi;
  return `${isi}\n\n${DISCLAIMER}`;
}

/**
 * Parser Markdown terbatas untuk format yang dipakai template: judul,
 * heading, paragraf, bullet, dan numbered list. Tidak mengeksekusi HTML.
 */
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

function teksPdf(teks: string): string {
  return teks
    .replace(/[–—]/g, '-')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\u00a0/g, ' ');
}

/** DOCX valid dengan teks editable, bukan screenshot. */
export async function buatDocx(teks: string, judul: string): Promise<Blob> {
  const isi = denganDisclaimer(teks);
  const blok = parseDokumen(isi);
  const children: Paragraph[] = [];

  for (const item of blok) {
    if (item.tipe === 'title') {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          alignment: AlignmentType.CENTER,
          spacing: { after: 240 },
          children: [
            new TextRun({
              text: item.teks || judul,
              bold: true,
              size: 32,
              font: 'Arial',
            }),
          ],
        }),
      );
      continue;
    }

    if (item.tipe === 'heading') {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 180, after: 100 },
          children: [
            new TextRun({ text: item.teks, bold: true, size: 24, font: 'Arial' }),
          ],
        }),
      );
      continue;
    }

    if (item.tipe === 'bullet') {
      children.push(
        new Paragraph({
          text: item.teks,
          bullet: { level: 0 },
          spacing: { after: 80 },
        }),
      );
      continue;
    }

    if (item.tipe === 'numbered') {
      children.push(
        new Paragraph({
          text: item.teks,
          indent: { left: 720 },
          spacing: { after: 80 },
        }),
      );
      continue;
    }

    children.push(
      new Paragraph({
        spacing: { after: 120, line: 276 },
        children: [new TextRun({ text: item.teks, size: 22, font: 'Arial' })],
      }),
    );
  }

  const dokumen = new Document({
    styles: {
      default: {
        document: {
          run: { font: 'Arial', size: 22 },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1134, right: 1134, bottom: 1134, left: 1134 },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBlob(dokumen);
}

/** PDF valid dengan teks selectable, A4, margin, dan pagination manual. */
export async function buatPdf(teks: string, judul: string): Promise<Blob> {
  const isi = denganDisclaimer(teks);
  const blok = parseDokumen(isi);
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });

  const lebarHalaman = 210;
  const tinggiHalaman = 297;
  const margin = 18;
  const lebarIsi = lebarHalaman - margin * 2;
  let y = margin;

  const pastikanRuang = (tinggi: number) => {
    if (y + tinggi > tinggiHalaman - margin) {
      doc.addPage();
      y = margin;
    }
  };

  for (const item of blok) {
    if (item.tipe === 'title') {
      pastikanRuang(12);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      const baris = doc.splitTextToSize(teksPdf(item.teks || judul), lebarIsi);
      for (const line of baris) {
        pastikanRuang(7);
        doc.text(line, lebarHalaman / 2, y, { align: 'center' });
        y += 7;
      }
      y += 3;
      continue;
    }

    if (item.tipe === 'heading') {
      pastikanRuang(10);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      const baris = doc.splitTextToSize(teksPdf(item.teks), lebarIsi);
      for (const line of baris) {
        pastikanRuang(6);
        doc.text(line, margin, y);
        y += 6;
      }
      y += 1.5;
      continue;
    }

    if (item.tipe === 'bullet' || item.tipe === 'numbered') {
      const teksBaris =
        item.tipe === 'bullet' ? `• ${item.teks}` : item.teks;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      const baris = doc.splitTextToSize(teksPdf(teksBaris), lebarIsi - 4);
      for (const line of baris) {
        pastikanRuang(5.4);
        doc.text(line, margin + 4, y);
        y += 5.4;
      }
      y += 1;
      continue;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    const baris = doc.splitTextToSize(teksPdf(item.teks), lebarIsi);
    for (const line of baris) {
      pastikanRuang(5.4);
      doc.text(line, margin, y);
      y += 5.4;
    }
    y += 1.2;
  }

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
