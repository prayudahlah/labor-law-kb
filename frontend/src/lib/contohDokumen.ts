const perusahaan = {
  nama_perusahaan: 'PT Contoh Sejahtera',
  alamat_perusahaan: 'Jl. Melati No. 10, Surakarta',
  kontak_perusahaan: '0271-123456',
  nama_penandatangan: 'Budi Santoso',
  jabatan_penandatangan: 'Direktur',
};

const pekerja = {
  nama_pekerja: 'Ani Wijaya',
  nik_pekerja: '3372010101010001',
  jabatan_pekerja: 'Staf Administrasi',
  alamat_pekerja: 'Jl. Kenanga No. 5, Surakarta',
  departemen: 'SDM dan Umum',
};

const surat = {
  tempat: 'Surakarta',
  tanggal_surat: '2026-12-01',
};

const atasan = {
  nama_atasan: 'Sari Dewi',
  jabatan_atasan: 'Manajer SDM',
};

export function contohUntuk(kode: string): Record<string, unknown> {
  switch (kode) {
    case 'peraturan_perusahaan':
      return {
        ...perusahaan,
        nomor_peraturan: '001/PP/2026',
        tanggal_berlaku: '2027-01-01',
        jam_mulai: '08:00',
        jam_selesai: '17:00',
        ketentuan_hari_libur: 'Hari libur resmi dan cuti bersama sesuai ketentuan pemerintah.',
        jabatan_dikecualikan_lembur: 'Manajer dan Kepala Bagian.',
        peraturan_lain: 'Tidak ada ketentuan tambahan.',
        masa_berlaku: '2 tahun',
        ...surat,
        tanggal_pengesahan: '2026-12-20',
      };
    case 'pkwt':
      return {
        ...perusahaan,
        ...pekerja,
        nomor_perjanjian: '001/PKWT/2026',
        tanggal_perjanjian: '2026-12-01',
        ...surat,
        unit_lokasi_kerja: 'Kantor Pusat',
        uraian_pekerjaan: 'Administrasi dan pengarsipan dokumen.',
        upah_pokok: 5000000,
        tunjangan_tetap: 500000,
        tunjangan_tidak_tetap: 0,
        tanggal_pembayaran_upah: 25,
        jam_mulai: '08:00',
        jam_selesai: '17:00',
        kota_penyelesaian_sengketa: 'Surakarta',
        tanggal_mulai_kontrak: '2027-01-05',
        tanggal_akhir_kontrak: '2028-01-04',
      };
    case 'pkwtt':
      return {
        ...perusahaan,
        ...pekerja,
        nomor_perjanjian: '001/PKWTT/2026',
        tanggal_perjanjian: '2026-12-01',
        ...surat,
        unit_lokasi_kerja: 'Kantor Pusat',
        uraian_pekerjaan: 'Administrasi dan pengarsipan dokumen.',
        upah_pokok: 5000000,
        tunjangan_tetap: 500000,
        tunjangan_tidak_tetap: 0,
        tanggal_pembayaran_upah: 25,
        jam_mulai: '08:00',
        jam_selesai: '17:00',
        kota_penyelesaian_sengketa: 'Surakarta',
        tanggal_mulai_kerja: '2027-01-05',
        masa_percobaan_bulan: 3,
        usia_pensiun: 58,
      };
    case 'penetapan_upah':
      return {
        ...perusahaan,
        ...pekerja,
        ...surat,
        nomor_surat: '005/UPAH/2026',
        status_pekerja: 'PKWTT',
        tanggal_mulai_kerja: '2025-01-06',
        gaji_pokok: 5000000,
        tunjangan_tetap: 500000,
        tunjangan_tidak_tetap: 0,
        upah_minimum: 2000000,
        tanggal_berlaku: '2027-01-01',
      };
    case 'penyesuaian_upah':
      return {
        ...perusahaan,
        ...pekerja,
        ...surat,
        nomor_surat: '006/UPAH/2026',
        tanggal_mulai_kerja: '2025-01-06',
        dasar_penyesuaian: 'Peninjauan berkala',
        keterangan_penyesuaian: 'Penyesuaian upah tahunan berdasarkan evaluasi kinerja.',
        gaji_pokok_lama: 5000000,
        tunjangan_tetap_lama: 500000,
        tunjangan_tidak_tetap_lama: 0,
        gaji_pokok: 5500000,
        tunjangan_tetap: 500000,
        tunjangan_tidak_tetap: 0,
        upah_minimum: 2000000,
        tanggal_berlaku: '2027-01-01',
      };
    case 'permohonan_cuti':
      return {
        ...perusahaan,
        ...pekerja,
        ...surat,
        ...atasan,
        nomor_surat: '003/CUTI/2026',
        masa_kerja_bulan: 12,
        jenis_cuti: 'tahunan',
        tanggal_mulai: '2027-01-04',
        tanggal_selesai: '2027-01-08',
        durasi_cuti: 5,
        sisa_cuti_sebelum: 8,
        alasan_cuti: 'Liburan keluarga.',
      };
    case 'persetujuan_cuti':
      return {
        ...perusahaan,
        ...pekerja,
        ...surat,
        nomor_surat: '004/CUTI/2026',
        masa_kerja_bulan: 12,
        jenis_cuti: 'tahunan',
        tanggal_mulai: '2027-01-04',
        tanggal_selesai: '2027-01-08',
        durasi_cuti: 5,
        sisa_cuti_sebelum: 8,
        tanggal_masuk_kembali: '2027-01-11',
        persetujuan_terkonfirmasi: true,
      };
    case 'pemberitahuan_phk':
      return {
        ...perusahaan,
        ...pekerja,
        ...surat,
        nomor_surat: '002/PHK/2026',
        masa_kerja_bulan: 120,
        upah_bulanan: 5000000,
        bentuk_hubungan_kerja: 'PKWTT',
        alasan_phk: 'EfisiensiRugi',
        tanggal_efektif: '2026-12-31',
      };
    case 'keputusan_phk':
      return {
        ...perusahaan,
        ...pekerja,
        ...surat,
        nomor_surat: '001/PHK/2026',
        masa_kerja_bulan: 120,
        upah_bulanan: 5000000,
        bentuk_hubungan_kerja: 'PKWTT',
        alasan_phk: 'EfisiensiRugi',
        tanggal_efektif: '2026-12-31',
        tanggal_pemberitahuan: '2026-12-01',
        uraian_dasar_final: 'Perundingan bipartit telah dilaksanakan dan disepakati.',
        prosedur_terkonfirmasi: true,
      };
    default:
      return {};
  }
}
