import { FIELD_LABEL } from '../config/constants';
import { ApiError } from '../services/client';
import { labelManusia } from './text';

type ButirGalat = { loc?: unknown; msg?: unknown };

function labelLokasi(loc: unknown): string {
  if (!Array.isArray(loc)) return '';
  for (let i = loc.length - 1; i >= 0; i -= 1) {
    const bagian = loc[i];
    if (typeof bagian === 'string') {
      return FIELD_LABEL[bagian] ?? labelManusia(bagian);
    }
  }
  return '';
}

export function pesanValidasi(pesan: string, label: string): string {
  const nama = label ? label.toLowerCase() : 'field ini';
  if (pesan === 'Dokumen PHK baru mendukung PKWTT; PKWT belum divalidasi') {
    return 'Surat PHK otomatis saat ini hanya tersedia untuk karyawan tetap (PKWTT). Untuk karyawan kontrak (PKWT), hak terkait PHK tetap ada, tetapi draf otomatis belum tersedia.';
  }
  if (pesan === 'Field required') return `Masukkan ${nama}.`;
  if (pesan === 'Field harus berupa bilangan bulat') {
    return `${label || 'Field ini'} harus berupa angka bulat.`;
  }
  if (pesan === 'Field harus berupa angka bulat') {
    return `${label || 'Field ini'} harus berupa angka bulat.`;
  }
  if (pesan === 'Field harus berupa angka') {
    return `${label || 'Field ini'} harus berupa angka.`;
  }
  if (pesan === 'Field harus berupa teks') {
    return `${label || 'Field ini'} harus berupa teks.`;
  }
  if (pesan === 'Field harus berupa boolean') {
    return `Pilih Ya atau Tidak untuk ${nama}.`;
  }
  if (pesan === 'Field harus berupa teks pilihan') {
    return `Pilih ${nama} dari daftar yang tersedia.`;
  }
  const batasAtas = /^Input should be less than or equal to ([\d.]+)\.?$/.exec(pesan);
  if (batasAtas) {
    if (nama.includes('cuti melahirkan')) {
      return 'Durasi cuti melahirkan yang didukung 3-6 bulan.';
    }
    return `${label || 'Nilai'} maksimal ${batasAtas[1]}.`;
  }
  const batasBawah = /^Input should be greater than or equal to ([\d.]+)\.?$/.exec(pesan);
  if (batasBawah) {
    return `${label || 'Nilai'} minimal ${batasBawah[1]}.`;
  }
  const lebihDari = /^Input should be greater than ([\d.]+)\.?$/.exec(pesan);
  if (lebihDari) {
    return `${label || 'Nilai'} harus lebih dari ${lebihDari[1]}.`;
  }
  if (pesan.startsWith('Saldo cuti tidak cukup')) {
    const cocok = /diminta\s+([\d.,]+),\s*tersedia\s+([\d.,]+)/i.exec(pesan);
    if (cocok) {
      return `Permintaan cuti ${cocok[1]} hari melebihi sisa cuti ${cocok[2]} hari.`;
    }
  }
  return pesan;
}

/**
 * Ubah error API menjadi pesan yang bisa dibaca pengguna.
 * Detail validasi 422 berbentuk list `{ loc, msg }`; detail mode SWRL
 * berbentuk string. Keduanya ditampilkan, bukan hanya "HTTP 422".
 */
export function pesanGalat(err: unknown): string {
  if (!(err instanceof ApiError)) {
    return err instanceof Error ? err.message : 'Terjadi kesalahan tak terduga.';
  }

  const detail = err.detail;
  if (typeof detail === 'string' && detail.trim().length > 0) {
    return pesanValidasi(detail, '');
  }

  if (Array.isArray(detail)) {
    const baris = (detail as ButirGalat[])
      .map((butir) => {
        const label = labelLokasi(butir.loc);
        const pesan = typeof butir.msg === 'string' ? butir.msg : 'nilai tidak valid';
        return pesanValidasi(pesan, label);
      })
      .filter((teks) => teks.length > 0);
    if (baris.length > 0) return baris.join('\n');
  }

  return err.message;
}
