import type { DokumenPreset } from '../types/api';

/** SEMENTARA — definisi & render template sampai backend menyediakan
 * `GET /dokumen/jenis` dan `POST /dokumen` untuk surat. */

export type TipeField = 'text' | 'textarea' | 'number' | 'date' | 'select';

export type TemplateField = {
  key: string;
  label: string;
  tipe: TipeField;
  wajib: boolean;
  pilihan?: { nilai: string; label: string }[];
  placeholder?: string;
  bantuan?: string;
};

export type NilaiHitung = {
  bulan_up?: number;
  bulan_upmk?: number;
  total_bulan?: number;
  nominal_up?: number;
  nominal_upmk?: number;
  nominal_total?: number;
  kompensasi_bulan?: number;
  nominal_kompensasi?: number;
};

export type HasilTemplate = {
  teks: string;
  pasal: string[];
};

export type TemplateDef = {
  kode: string;
  label: string;
  /** Baris kop di awal teks (0 = tanpa kop). */
  kopBaris: number;
  /** Baris judul setelah kop yang ditampilkan center + bold. */
  judulBaris: number;
  fields: TemplateField[];
  hitungTopik?: 'PHK' | 'PKWT';
  /** Fakta untuk /infer; null bila belum lengkap. */
  inferFakta?: (fakta: Record<string, string>) => Record<string, unknown> | null;
  /** Petakan hasil /infer ke nilai tampilan. */
  mapHasil?: (
    rincian: Record<string, number | string>,
    nominal: number | null,
    fakta: Record<string, string>,
  ) => NilaiHitung;
  render: (fakta: Record<string, string>, nilai: NilaiHitung) => HasilTemplate;
  validasi?: (fakta: Record<string, string>) => string[];
};

export type GrupTemplate = {
  label: string;
  varian: TemplateDef[];
};

/* ------------------------------------------------------------------ */
/* Util                                                                */
/* ------------------------------------------------------------------ */

const BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const fmtTanggal = (iso: string): string => {
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!cocok) return iso;
  return `${Number(cocok[3])} ${BULAN[Number(cocok[2]) - 1]} ${cocok[1]}`;
};

const fmtHari = (iso: string): string => {
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!cocok) return '';
  const d = new Date(Number(cocok[1]), Number(cocok[2]) - 1, Number(cocok[3]));
  return HARI[d.getDay()] ?? '';
};

const fmtRupiah = (nilai: number): string =>
  new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(nilai);

const fmtDesimal = (nilai: number): string =>
  new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(nilai);

const angka = (teks: string | undefined): number => {
  const n = Number(String(teks ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

const masaKerjaTeks = (bulan: number): string => {
  if (!bulan || bulan <= 0) return '-';
  if (bulan < 12) return `${bulan} bulan`;
  const tahun = Math.floor(bulan / 12);
  const sisa = bulan % 12;
  const dasar = sisa === 0 ? `${tahun} tahun` : `${tahun} tahun ${sisa} bulan`;
  return `${dasar} (${bulan} bulan)`;
};

const selisihBulan = (mulai: string, selesai: string): number => {
  const a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(mulai);
  const b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(selesai);
  if (!a || !b) return 0;
  const da = new Date(Number(a[1]), Number(a[2]) - 1, Number(a[3]));
  const db = new Date(Number(b[1]), Number(b[2]) - 1, Number(b[3]));
  let bulan =
    (db.getFullYear() - da.getFullYear()) * 12 + (db.getMonth() - da.getMonth());
  if (db.getDate() < da.getDate()) bulan -= 1;
  return Math.max(0, bulan);
};

const tambahHari = (iso: string, hari: number): string => {
  const c = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!c) return iso;
  const d = new Date(Number(c[1]), Number(c[2]) - 1, Number(c[3]));
  d.setDate(d.getDate() + hari);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const tambahBulan = (iso: string, bulan: number): string => {
  const c = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!c) return iso;
  const d = new Date(Number(c[1]), Number(c[2]) - 1, Number(c[3]));
  d.setMonth(d.getMonth() + bulan);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const isi = (teks: string, peta: Record<string, string>): string =>
  teks.replace(/\{([a-zA-Z0-9_]+)\}/g, (_utuh, kunci: string) => peta[kunci] ?? '');

/* ------------------------------------------------------------------ */
/* Field bersama                                                       */
/* ------------------------------------------------------------------ */

const KOP: TemplateField[] = [
  { key: 'nama_perusahaan', label: 'Nama perusahaan', tipe: 'text', wajib: true },
  {
    key: 'alamat_perusahaan',
    label: 'Alamat perusahaan',
    tipe: 'textarea',
    wajib: true,
    placeholder: 'Jalan, RT/RW, Kecamatan, Kabupaten/Kota, Provinsi, Kode Pos',
  },
  { key: 'telepon_perusahaan', label: 'Telepon perusahaan', tipe: 'text', wajib: false },
];

const TTD_PERUSAHAAN: TemplateField[] = [
  { key: 'tempat', label: 'Kota/Kabupaten', tipe: 'text', wajib: true },
  { key: 'tanggal_surat', label: 'Tanggal surat', tipe: 'date', wajib: true },
  { key: 'nama_penandatangan', label: 'Nama penandatangan', tipe: 'text', wajib: true },
  { key: 'jabatan_penandatangan', label: 'Jabatan penandatangan', tipe: 'text', wajib: true },
];

/* ------------------------------------------------------------------ */
/* PHK                                                                 */
/* ------------------------------------------------------------------ */

const ALASAN_PHK = [
  { nilai: 'EfisiensiRugi', label: 'efisiensi karena perusahaan mengalami kerugian', pasal: 'Pasal 43 ayat (1)' },
  { nilai: 'EfisiensiMencegahRugi', label: 'efisiensi untuk mencegah kerugian', pasal: 'Pasal 43 ayat (2)' },
  { nilai: 'TutupKarenaRugi', label: 'perusahaan tutup karena mengalami kerugian', pasal: 'Pasal 44 ayat (1)' },
  { nilai: 'TutupBukanKarenaRugi', label: 'perusahaan tutup bukan karena kerugian', pasal: 'Pasal 44 ayat (2)' },
  { nilai: 'ForceMajeureTutup', label: 'perusahaan tutup karena keadaan memaksa', pasal: 'Pasal 45 ayat (1)' },
  { nilai: 'ForceMajeureTidakTutup', label: 'keadaan memaksa tanpa penutupan perusahaan', pasal: 'Pasal 45 ayat (2)' },
  { nilai: 'PKPUKarenaRugi', label: 'penundaan kewajiban pembayaran utang karena kerugian', pasal: 'Pasal 46 ayat (1)' },
  { nilai: 'PKPUKarenaTidakRugi', label: 'penundaan kewajiban pembayaran utang bukan karena kerugian', pasal: 'Pasal 46 ayat (2)' },
  { nilai: 'Pailit', label: 'perusahaan dinyatakan pailit', pasal: 'Pasal 47' },
  { nilai: 'Merger', label: 'penggabungan, peleburan, atau pemisahan perusahaan', pasal: 'Pasal 41' },
  { nilai: 'Pengambilalihan', label: 'pengambilalihan perusahaan', pasal: 'Pasal 42 ayat (1)' },
  { nilai: 'PengambilalihanUbahSyarat', label: 'pengambilalihan yang mengubah syarat kerja', pasal: 'Pasal 42 ayat (2)' },
  { nilai: 'PelanggaranSP', label: 'pelanggaran ketentuan kerja setelah tiga surat peringatan', pasal: 'Pasal 52 ayat (1)' },
  { nilai: 'PelanggaranMendesak', label: 'pelanggaran bersifat mendesak', pasal: 'Pasal 52 ayat (2)' },
  { nilai: 'Mangkir', label: 'mangkir lima hari kerja atau lebih', pasal: 'Pasal 51' },
  { nilai: 'DitahanMerugikan', label: 'ditahan karena dugaan tindak pidana dan merugikan perusahaan', pasal: 'Pasal 54 ayat (1)' },
  { nilai: 'DitahanTidakMerugikan', label: 'ditahan karena dugaan tindak pidana tanpa kerugian perusahaan', pasal: 'Pasal 54 ayat (2)' },
  { nilai: 'SakitBerkepanjangan', label: 'sakit berkepanjangan atau cacat akibat kecelakaan kerja', pasal: 'Pasal 55 ayat (1)' },
  { nilai: 'Pensiun', label: 'memasuki usia pensiun', pasal: 'Pasal 56' },
];

const REGULASI = 'Peraturan Pemerintah Nomor 35 Tahun 2021';

const PHK_BERSAMA: TemplateField[] = [
  ...KOP,
  { key: 'nomor_surat', label: 'Nomor surat', tipe: 'text', wajib: true },
  { key: 'nama_pekerja', label: 'Nama pekerja', tipe: 'text', wajib: true },
  { key: 'jabatan_pekerja', label: 'Jabatan pekerja', tipe: 'text', wajib: true },
  { key: 'alamat_pekerja', label: 'Alamat pekerja', tipe: 'textarea', wajib: true },
  { key: 'masa_kerja_bulan', label: 'Masa kerja (bulan)', tipe: 'number', wajib: true },
  { key: 'upah_bulanan', label: 'Upah sebulan (Rp)', tipe: 'number', wajib: true },
  { key: 'alasan_phk', label: 'Alasan PHK', tipe: 'select', wajib: true, pilihan: ALASAN_PHK.map(({ nilai, label }) => ({ nilai, label })) },
  { key: 'tanggal_efektif', label: 'Tanggal efektif PHK', tipe: 'date', wajib: true },
  ...TTD_PERUSAHAAN,
];

const PHK_KEPUTUSAN: TemplateField[] = [
  { key: 'tanggal_pemberitahuan', label: 'Tanggal surat pemberitahuan', tipe: 'date', wajib: true },
  { key: 'nomor_pemberitahuan', label: 'Nomor surat pemberitahuan', tipe: 'text', wajib: false },
  {
    key: 'status_penolakan',
    label: 'Dasar penyelesaian',
    tipe: 'select',
    wajib: true,
    pilihan: [
      { nilai: 'tidak_ada_penolakan', label: 'Tidak ada penolakan dari pekerja' },
      { nilai: 'bipartit_selesai', label: 'Kesepakatan bipartit' },
      { nilai: 'putusan_phi', label: 'Putusan Pengadilan Hubungan Industrial' },
    ],
  },
  { key: 'nomor_kesepakatan', label: 'Nomor kesepakatan bipartit', tipe: 'text', wajib: false },
  { key: 'tanggal_kesepakatan', label: 'Tanggal kesepakatan bipartit', tipe: 'date', wajib: false },
  { key: 'nomor_putusan', label: 'Nomor putusan PHI', tipe: 'text', wajib: false },
  { key: 'tanggal_putusan', label: 'Tanggal putusan PHI', tipe: 'date', wajib: false },
];

const hitungPhk = (rincian: Record<string, number | string>, _nominal: number | null, fakta: Record<string, string>): NilaiHitung => {
  const upah = angka(fakta.upah_bulanan);
  const bulanUp = Number(rincian.pesangon_bulan ?? 0);
  const bulanUpmk = Number(rincian.upmk_bulan ?? 0);
  const total = Number(rincian.total_bulan ?? 0);
  const nominalUp = Math.round(bulanUp * upah);
  const nominalUpmk = Math.round(bulanUpmk * upah);
  return {
    bulan_up: bulanUp,
    bulan_upmk: bulanUpmk,
    total_bulan: total,
    nominal_up: nominalUp,
    nominal_upmk: nominalUpmk,
    nominal_total: nominalUp + nominalUpmk,
  };
};

const renderPhk = (varian: 'pemberitahuan' | 'keputusan') =>
  (fakta: Record<string, string>, nilai: NilaiHitung): HasilTemplate => {
    const alasan = ALASAN_PHK.find((a) => a.nilai === fakta.alasan_phk);
    const status = fakta.status_penolakan ?? 'tidak_ada_penolakan';
    const nomorPemberitahuan = (fakta.nomor_pemberitahuan ?? '').trim();
    const tanggalPemberitahuan = fmtTanggal(fakta.tanggal_pemberitahuan ?? '');

    const uraian =
      status === 'bipartit_selesai'
        ? `Pemutusan Hubungan Kerja diselesaikan berdasarkan kesepakatan para pihak dalam perundingan bipartit Nomor ${fakta.nomor_kesepakatan ?? ''} tanggal ${fmtTanggal(fakta.tanggal_kesepakatan ?? '')}, sesuai Pasal 39 ayat (2) ${REGULASI}.`
        : status === 'putusan_phi'
          ? `Pemutusan Hubungan Kerja dilaksanakan berdasarkan putusan Pengadilan Hubungan Industrial Nomor ${fakta.nomor_putusan ?? ''} tanggal ${fmtTanggal(fakta.tanggal_putusan ?? '')}.`
          : `Pekerja tidak menyampaikan penolakan dalam jangka waktu 7 (tujuh) hari kerja sebagaimana diatur dalam Pasal 39 ayat (1) ${REGULASI}. Selanjutnya perusahaan melaporkan Pemutusan Hubungan Kerja kepada instansi ketenagakerjaan sesuai Pasal 38 ${REGULASI}.`;

    const peta: Record<string, string> = {
      nama_perusahaan: fakta.nama_perusahaan ?? '',
      alamat_perusahaan: fakta.alamat_perusahaan ?? '',
      telepon_perusahaan: fakta.telepon_perusahaan ?? '',
      nomor_surat: fakta.nomor_surat ?? '',
      perihal: varian === 'keputusan' ? 'Keputusan PHK' : 'Pemberitahuan Rencana PHK',
      lampiran: '1 (satu) berkas',
      tempat: fakta.tempat ?? '',
      tanggal_surat: fmtTanggal(fakta.tanggal_surat ?? ''),
      nama_pekerja: fakta.nama_pekerja ?? '',
      jabatan_pekerja: fakta.jabatan_pekerja ?? '',
      alamat_pekerja: fakta.alamat_pekerja ?? '',
      masa_kerja: masaKerjaTeks(angka(fakta.masa_kerja_bulan)),
      upah_bulanan: fmtRupiah(angka(fakta.upah_bulanan)),
      alasan_phk: alasan?.label ?? '',
      pasal_rujukan: alasan?.pasal ?? '',
      regulasi: REGULASI,
      pasal_uph: 'Pasal 40 ayat (4)',
      pasal_penolakan: 'Pasal 39 ayat (1)',
      tanggal_efektif: fmtTanggal(fakta.tanggal_efektif ?? ''),
      nama_penandatangan: fakta.nama_penandatangan ?? '',
      jabatan_penandatangan: fakta.jabatan_penandatangan ?? '',
      tanggal_pemberitahuan: tanggalPemberitahuan,
      surat_pemberitahuan: nomorPemberitahuan
        ? `surat pemberitahuan Nomor ${nomorPemberitahuan} tanggal ${tanggalPemberitahuan}`
        : `surat pemberitahuan tanggal ${tanggalPemberitahuan}`,
      uraian_dasar_final: uraian,
      bulan_up: nilai.bulan_up === undefined ? '…' : fmtDesimal(nilai.bulan_up),
      bulan_upmk: nilai.bulan_upmk === undefined ? '…' : fmtDesimal(nilai.bulan_upmk),
      total_bulan: nilai.total_bulan === undefined ? '…' : fmtDesimal(nilai.total_bulan),
      nominal_up: nilai.nominal_up === undefined ? '…' : fmtRupiah(nilai.nominal_up),
      nominal_upmk: nilai.nominal_upmk === undefined ? '…' : fmtRupiah(nilai.nominal_upmk),
      nominal_total: nilai.nominal_total === undefined ? '…' : fmtRupiah(nilai.nominal_total),
    };

    const teks = isi(TEKS_PHK[varian], peta).replace(/\s+$/, '');
    const lampiran = [
      'Pasal 37 ayat (3)',
      'Pasal 40 ayat (1)',
      'Pasal 40 ayat (4)',
      ...(alasan ? [alasan.pasal] : []),
      ...(varian === 'keputusan' && status === 'tidak_ada_penolakan' ? ['Pasal 38'] : []),
      ...(varian === 'keputusan' && status === 'bipartit_selesai' ? ['Pasal 39 ayat (2)'] : []),
    ];
    return { teks, pasal: [...new Set(lampiran)] };
  };

const TEKS_PHK: Record<'pemberitahuan' | 'keputusan', string> = {
  pemberitahuan: `{nama_perusahaan}
{alamat_perusahaan}
Telepon: {telepon_perusahaan}

SURAT PEMBERITAHUAN PEMUTUSAN HUBUNGAN KERJA
Nomor: {nomor_surat}

Perihal   : {perihal}
Lampiran  : {lampiran}

Kepada Yth,
{nama_pekerja}
{jabatan_pekerja}
{alamat_pekerja}

Dengan hormat,
Berdasarkan pertimbangan perusahaan dan ketentuan peraturan perundang-undangan di bidang ketenagakerjaan, melalui surat ini kami bermaksud memberitahukan rencana Pemutusan Hubungan Kerja (PHK) terhadap pekerja dengan identitas sebagai berikut:
  Nama         : {nama_pekerja}
  Jabatan      : {jabatan_pekerja}
  Alamat       : {alamat_pekerja}
  Masa Kerja   : {masa_kerja}
  Upah Bulanan : Rp{upah_bulanan}

Rencana PHK ini dilakukan dengan alasan {alasan_phk}, sebagaimana diatur dalam {pasal_rujukan} {regulasi}.

Sehubungan dengan rencana PHK tersebut, perusahaan akan memenuhi hak-hak pekerja dengan rincian sebagai berikut:
Uang Pesangon: sebesar {bulan_up} bulan upah, senilai Rp{nominal_up}.
Uang Penghargaan Masa Kerja (UPMK): sebesar {bulan_upmk} bulan upah, senilai Rp{nominal_upmk}.
Uang Penggantian Hak (UPH): diberikan sesuai ketentuan {pasal_uph} {regulasi}.

Dengan demikian, total uang pesangon dan UPMK yang menjadi hak pekerja adalah sebesar {total_bulan} bulan upah atau Rp{nominal_total}, belum termasuk UPH.
Rencana Pemutusan Hubungan Kerja tersebut akan berlaku efektif pada tanggal {tanggal_efektif}.

Apabila pekerja tidak menyetujui rencana PHK ini, pekerja dapat menyampaikan penolakan secara tertulis disertai alasan paling lama 7 (tujuh) hari kerja setelah menerima surat pemberitahuan ini, sesuai dengan ketentuan {pasal_penolakan} {regulasi}.

Demikian surat pemberitahuan ini kami sampaikan untuk diketahui dan ditindaklanjuti sebagaimana mestinya.

{tempat}, {tanggal_surat}

[TTD]

{nama_penandatangan}
{jabatan_penandatangan}`,
  keputusan: `{nama_perusahaan}
{alamat_perusahaan}
Telepon: {telepon_perusahaan}

SURAT KEPUTUSAN PEMUTUSAN HUBUNGAN KERJA
Nomor: {nomor_surat}

Perihal   : {perihal}
Lampiran  : {lampiran}

Kepada Yth,
{nama_pekerja}
{jabatan_pekerja}
{alamat_pekerja}

Dengan hormat,
Berdasarkan pertimbangan perusahaan dan ketentuan peraturan perundang-undangan di bidang ketenagakerjaan, melalui surat ini kami bermaksud memberitahukan keputusan pemutusan hubungan kerja yang telah diberitahukan sebelumnya.

Yang bertanda tangan di bawah ini:
Nama: {nama_penandatangan}
Jabatan: {jabatan_penandatangan}
Perusahaan: {nama_perusahaan}
Dengan ini menyatakan telah mengambil keputusan Pemutusan Hubungan Kerja (PHK) terhadap pekerja berikut:
Nama: {nama_pekerja}
Jabatan: {jabatan_pekerja}
Alamat: {alamat_pekerja}
Masa Kerja: {masa_kerja}
Upah Bulanan: Rp{upah_bulanan}

A. DASAR PEMUTUSAN HUBUNGAN KERJA
Pemutusan Hubungan Kerja dilakukan dengan alasan {alasan_phk}, sebagaimana diatur dalam {pasal_rujukan} {regulasi}.
Perusahaan telah menyampaikan {surat_pemberitahuan} kepada pekerja, sesuai dengan ketentuan peraturan perundang-undangan.
Adapun proses penyelesaian PHK didasarkan pada kondisi berikut:
{uraian_dasar_final}
B. HAK PEKERJA
Sebagai akibat dari Pemutusan Hubungan Kerja, perusahaan berkewajiban memenuhi hak-hak pekerja dengan rincian sebagai berikut:
Uang Pesangon: sebesar {bulan_up} bulan upah, senilai Rp{nominal_up}.
Uang Penghargaan Masa Kerja (UPMK): sebesar {bulan_upmk} bulan upah, senilai Rp{nominal_upmk}.
Uang Penggantian Hak (UPH): diberikan sesuai ketentuan {pasal_uph} {regulasi}.
Dengan demikian, total uang pesangon dan UPMK yang menjadi hak pekerja adalah sebesar {total_bulan} bulan upah atau Rp{nominal_total}, belum termasuk UPH.
C. KETETAPAN
Berdasarkan alasan dan proses penyelesaian sebagaimana telah diuraikan, perusahaan memutuskan Pemutusan Hubungan Kerja terhadap {nama_pekerja}, yang berlaku efektif sejak tanggal {tanggal_efektif}.

Sejak tanggal tersebut, hubungan kerja antara perusahaan dan pekerja dinyatakan berakhir sesuai dengan ketentuan peraturan perundang-undangan yang berlaku.
Demikian surat keputusan ini dibuat untuk diketahui dan dilaksanakan sebagaimana mestinya.

{tempat}, {tanggal_surat}

[TTD]

{nama_penandatangan}
{jabatan_penandatangan}`,
};

/* ------------------------------------------------------------------ */
/* Cuti                                                                */
/* ------------------------------------------------------------------ */

const JENIS_CUTI = [
  { nilai: 'tahunan', label: 'tahunan' },
  { nilai: 'haid', label: 'haid' },
  { nilai: 'menikah', label: 'menikah' },
  { nilai: 'keluarga', label: 'keluarga' },
  { nilai: 'kematian', label: 'kematian' },
  { nilai: 'melahirkan', label: 'melahirkan' },
  { nilai: 'keguguran', label: 'keguguran' },
];

const CUTI_INTI: TemplateField[] = [
  { key: 'nama_pemohon', label: 'Nama pemohon', tipe: 'text', wajib: true },
  { key: 'nik', label: 'NIK', tipe: 'text', wajib: true },
  { key: 'jabatan_pemohon', label: 'Jabatan pemohon', tipe: 'text', wajib: true },
  { key: 'jenis_cuti', label: 'Jenis cuti', tipe: 'select', wajib: true, pilihan: JENIS_CUTI },
  { key: 'lama_cuti', label: 'Lama cuti', tipe: 'number', wajib: true, bantuan: 'Satuan otomatis: hari (bulan untuk melahirkan).' },
  { key: 'tanggal_mulai', label: 'Tanggal mulai', tipe: 'date', wajib: true },
  { key: 'masa_kerja_bulan', label: 'Masa kerja (bulan)', tipe: 'number', wajib: true },
];

const hitungCuti = (fakta: Record<string, string>) => {
  const jenis = fakta.jenis_cuti || 'tahunan';
  const lama = Math.max(0, angka(fakta.lama_cuti));
  const mulai = fakta.tanggal_mulai ?? '';
  const selesai =
    jenis === 'melahirkan'
      ? tambahHari(tambahBulan(mulai, lama), -1)
      : tambahHari(mulai, Math.max(0, lama - 1));
  return {
    jenis,
    lama,
    mulai,
    selesai,
    masuk: tambahHari(selesai, 1),
    satuan: jenis === 'melahirkan' ? 'bulan' : 'hari',
    alasan: JENIS_CUTI.find((j) => j.nilai === jenis)?.label ?? jenis,
  };
};

const pasalCuti = (jenis: string): string[] => {
  if (jenis === 'tahunan') return ['Pasal 79 ayat (3) UU 6/2023'];
  if (jenis === 'haid') return ['Pasal 81 ayat (1) UU 13/2003'];
  if (jenis === 'keguguran') return ['Pasal 82 ayat (2) UU 13/2003'];
  if (jenis === 'melahirkan')
    return ['Pasal 4 ayat (3) huruf a UU 4/2024', 'Pasal 5 ayat (2) UU 4/2024'];
  return ['Pasal 93 ayat (4) UU 13/2003', 'Pasal 41 ayat (3) PP 36/2021'];
};

const renderCuti = (varian: 'permohonan' | 'persetujuan') =>
  (fakta: Record<string, string>): HasilTemplate => {
    const c = hitungCuti(fakta);
    const peta: Record<string, string> = {
      nama_perusahaan: fakta.nama_perusahaan ?? '',
      alamat_perusahaan: fakta.alamat_perusahaan ?? '',
      telepon_perusahaan: fakta.telepon_perusahaan ?? '',
      nomor_surat: fakta.nomor_surat ?? '',
      perihal: `Persetujuan Cuti ${c.alasan}`,
      lampiran: '1 (satu) berkas',
      tempat: fakta.tempat ?? '',
      tanggal_surat: fmtTanggal(fakta.tanggal_surat ?? ''),
      nama_pemohon: fakta.nama_pemohon ?? '',
      nik: fakta.nik ?? '',
      jabatan_pemohon: fakta.jabatan_pemohon ?? '',
      jabatan_penyetuju: fakta.jabatan_penyetuju ?? '',
      alasan_cuti: c.alasan,
      lama_cuti: String(c.lama),
      satuan: c.satuan,
      tanggal_mulai: fmtTanggal(c.mulai),
      tanggal_selesai: fmtTanggal(c.selesai),
      tanggal_masuk_kembali: fmtTanggal(c.masuk),
      nama_pemberi_izin: fakta.nama_pemberi_izin ?? '',
      jabatan_pemberi_izin: fakta.jabatan_pemberi_izin ?? '',
    };
    const teksDasar = isi(TEKS_CUTI[varian], peta).replace(/\s+$/, '');
    const pasal = pasalCuti(c.jenis);
    return { teks: `${teksDasar}\n\n${lampiranTeks(pasal)}`, pasal };
  };

const TEKS_CUTI: Record<'permohonan' | 'persetujuan', string> = {
  permohonan: `SURAT PERMOHONAN CUTI

{tempat}, {tanggal_surat}

Kepada Yth,
{jabatan_penyetuju}
{nama_perusahaan}

Dengan hormat,
Saya yang bertanda tangan di bawah ini:
  Nama    : {nama_pemohon}
  NIK     : {nik}
  Jabatan : {jabatan_pemohon}
Dengan ini, bermaksud untuk mengajukan permohonan cuti {alasan_cuti} selama {lama_cuti} {satuan} ke depan terhitung mulai tanggal {tanggal_mulai}.

Demikian surat permohonan cuti ini saya sampaikan. Atas perhatiannya saya ucapkan terima kasih.

Hormat saya,

[TTD]

{nama_pemohon}
{jabatan_pemohon}`,
  persetujuan: `{nama_perusahaan}
{alamat_perusahaan}
Telepon: {telepon_perusahaan}

SURAT PERSETUJUAN CUTI

Nomor    : {nomor_surat}
Perihal  : {perihal}
Lampiran : {lampiran}

Dengan hormat,
Berdasarkan surat permohonan cuti {alasan_cuti} yang diajukan oleh Saudara/Bapak/Ibu:
  Nama    : {nama_pemohon}
  NIK     : {nik}
  Jabatan : {jabatan_pemohon}
Dengan ini, saya yang bertanda tangan di bawah ini:
  Nama    : {nama_pemberi_izin}
  Jabatan : {jabatan_pemberi_izin}
Menyatakan bahwa:
MENYETUJUI permohonan cuti {alasan_cuti} kepada Saudara/Bapak/Ibu {nama_pemohon}, selama {lama_cuti} {satuan}, terhitung mulai tanggal {tanggal_mulai} sampai dengan tanggal {tanggal_selesai}.
Cuti tersebut diberikan sesuai dengan peraturan yang berlaku, dengan tetap memperoleh upah sesuai dengan ketentuan peraturan perundang-undangan yang berlaku (terlampir).
Saudara/Bapak/Ibu {nama_pemohon} diwajibkan kembali bekerja pada tanggal {tanggal_masuk_kembali}.
Selama periode cuti, tugas dan tanggung jawab Saudara/Bapak/Ibu {nama_pemohon} akan dikoordinasikan sesuai kebijakan perusahaan dan memastikan semua tugas dapat diselesaikan atau dialihkan kepada rekan yang ditunjuk.

Demikian surat persetujuan cuti ini dibuat untuk digunakan sebagaimana mestinya.

{tempat}, {tanggal_surat}
Pemberi Izin

[TTD]

{nama_pemberi_izin}
{jabatan_pemberi_izin}`,
};

/* ------------------------------------------------------------------ */
/* PKWT                                                               */
/* ------------------------------------------------------------------ */

const PKWT_FIELDS: TemplateField[] = [
  { key: 'nomor_perjanjian', label: 'Nomor perjanjian', tipe: 'text', wajib: true },
  { key: 'tanggal_perjanjian', label: 'Tanggal perjanjian', tipe: 'date', wajib: true },
  { key: 'kota_perjanjian', label: 'Kota perjanjian', tipe: 'text', wajib: true },
  { key: 'kota_perselisihan', label: 'Kota penyelesaian sengketa', tipe: 'text', wajib: false },
  ...KOP,
  { key: 'nama_wakil', label: 'Nama wakil perusahaan', tipe: 'text', wajib: true },
  { key: 'jabatan_wakil', label: 'Jabatan wakil', tipe: 'text', wajib: true },
  { key: 'nama_pekerja', label: 'Nama pekerja', tipe: 'text', wajib: true },
  { key: 'nik', label: 'NIK', tipe: 'text', wajib: true },
  { key: 'alamat_pekerja', label: 'Alamat pekerja', tipe: 'textarea', wajib: true },
  { key: 'jabatan_pekerja', label: 'Jabatan pekerja', tipe: 'text', wajib: true },
  { key: 'unit_kerja', label: 'Unit/lokasi kerja', tipe: 'text', wajib: true },
  { key: 'uraian_pekerjaan', label: 'Uraian pekerjaan', tipe: 'textarea', wajib: true },
  { key: 'tanggal_mulai', label: 'Tanggal mulai', tipe: 'date', wajib: true },
  { key: 'tanggal_selesai', label: 'Tanggal selesai', tipe: 'date', wajib: true },
  { key: 'upah_pokok', label: 'Upah pokok (Rp)', tipe: 'number', wajib: true },
  { key: 'tunjangan_tetap', label: 'Tunjangan tetap (Rp)', tipe: 'number', wajib: false },
  { key: 'tunjangan_tidak_tetap', label: 'Tunjangan tidak tetap (Rp)', tipe: 'number', wajib: false },
  { key: 'tanggal_pembayaran_upah', label: 'Tanggal pembayaran upah', tipe: 'number', wajib: true },
  { key: 'jam_mulai', label: 'Jam mulai', tipe: 'text', wajib: true, placeholder: '08:00' },
  { key: 'jam_selesai', label: 'Jam selesai', tipe: 'text', wajib: true, placeholder: '16:00' },
  { key: 'nama_pejabat', label: 'Nama penandatangan', tipe: 'text', wajib: true },
  { key: 'jabatan_pejabat', label: 'Jabatan penandatangan', tipe: 'text', wajib: true },
];

const upahTotal = (fakta: Record<string, string>): number =>
  angka(fakta.upah_pokok) + angka(fakta.tunjangan_tetap) + angka(fakta.tunjangan_tidak_tetap);

/** Masa kerja PKWT inklusif: 1 Des–31 Mei = 6 bulan. */
const masaKerjaPkwt = (fakta: Record<string, string>): number =>
  selisihBulan(
    fakta.tanggal_mulai ?? '',
    fakta.tanggal_selesai ? tambahHari(fakta.tanggal_selesai, 1) : '',
  );

const hitungPkwt = (
  rincian: Record<string, number | string>,
  _nominal: number | null,
  fakta: Record<string, string>,
): NilaiHitung => {
  const kompensasi = Number(rincian.kompensasi_bulan ?? 0);
  const upah = upahTotal(fakta);
  return {
    kompensasi_bulan: kompensasi,
    nominal_kompensasi: Math.round(kompensasi * upah),
  };
};

const renderPkwt = (fakta: Record<string, string>, nilai: NilaiHitung): HasilTemplate => {
  const upah = upahTotal(fakta);
  const masaKerja = masaKerjaPkwt(fakta);
  const peta: Record<string, string> = {
    nomor_perjanjian: fakta.nomor_perjanjian ?? '',
    hari: fmtHari(fakta.tanggal_perjanjian ?? ''),
    tanggal_perjanjian: fmtTanggal(fakta.tanggal_perjanjian ?? ''),
    kota_perjanjian: fakta.kota_perjanjian ?? '',
    kota_perselisihan: fakta.kota_perselisihan || fakta.kota_perjanjian || '',
    nama_perusahaan: fakta.nama_perusahaan ?? '',
    alamat_perusahaan: fakta.alamat_perusahaan ?? '',
    telepon_perusahaan: fakta.telepon_perusahaan ?? '',
    nama_wakil: fakta.nama_wakil ?? '',
    jabatan_wakil: fakta.jabatan_wakil ?? '',
    nama_pekerja: fakta.nama_pekerja ?? '',
    nik: fakta.nik ?? '',
    alamat_pekerja: fakta.alamat_pekerja ?? '',
    jabatan_pekerja: fakta.jabatan_pekerja ?? '',
    unit_kerja: fakta.unit_kerja ?? '',
    uraian_pekerjaan: fakta.uraian_pekerjaan ?? '',
    tanggal_mulai: fmtTanggal(fakta.tanggal_mulai ?? ''),
    tanggal_selesai: fmtTanggal(fakta.tanggal_selesai ?? ''),
    upah_total: fmtRupiah(upah),
    upah_pokok: fmtRupiah(angka(fakta.upah_pokok)),
    tunjangan_tetap: fmtRupiah(angka(fakta.tunjangan_tetap)),
    tunjangan_tidak_tetap: fmtRupiah(angka(fakta.tunjangan_tidak_tetap)),
    tanggal_pembayaran_upah: fakta.tanggal_pembayaran_upah ?? '',
    jam_mulai: fakta.jam_mulai ?? '',
    jam_selesai: fakta.jam_selesai ?? '',
    masa_kerja_bulan: String(masaKerja),
    kompensasi_bulan:
      nilai.kompensasi_bulan === undefined ? '…' : fmtDesimal(nilai.kompensasi_bulan),
    nominal_kompensasi:
      nilai.nominal_kompensasi === undefined ? '…' : fmtRupiah(nilai.nominal_kompensasi),
    nama_pejabat: fakta.nama_pejabat || fakta.nama_wakil || '',
    jabatan_pejabat: fakta.jabatan_pejabat || fakta.jabatan_wakil || '',
  };
  const teksDasar = isi(TEKS_PKWT, peta).replace(/\s+$/, '');
  const pasal = [
    'Pasal 8 ayat (1) PP 35/2021',
    'Pasal 14 ayat (1) PP 35/2021',
    'Pasal 15 ayat (1) PP 35/2021',
    'Pasal 16 ayat (1) PP 35/2021',
  ];
  return { teks: `${teksDasar}\n\n${lampiranTeks(pasal)}`, pasal };
};

const TEKS_PKWT = `PERJANJIAN KERJA WAKTU TERTENTU (PKWT)
Nomor: {nomor_perjanjian}

Pada hari ini, {hari}, tanggal {tanggal_perjanjian} di {kota_perjanjian}, {nama_perusahaan}, beralamat di {alamat_perusahaan}, diwakili oleh {nama_wakil} selaku {jabatan_wakil} ("Perusahaan"), dan {nama_pekerja}, NIK {nik}, beralamat di {alamat_pekerja} ("Pekerja"), sepakat membuat perjanjian kerja ini. UUK = UU 13/2003 sebagaimana diubah dengan UU 6/2023; PP 35 = PP 35/2021; PP 36 = PP 36/2021.

Bentuk. Perjanjian ini tertulis, berbahasa Indonesia dan berhuruf latin; bila ada versi bahasa asing dan penafsirannya berbeda, bahasa Indonesia yang berlaku (Ps. 57 ayat (1)–(2) UUK). Perusahaan mencatatkannya kepada kementerian ketenagakerjaan paling lambat 3 hari sejak ditandatangani (Ps. 14 ayat (1) PP 35).

Pekerjaan. Pekerja dipekerjakan sebagai {jabatan_pekerja} di {unit_kerja} untuk pekerjaan {uraian_pekerjaan} yang menurut jenis dan sifatnya akan selesai dalam waktu tertentu (Ps. 59 ayat (1) UUK). Pekerjaan ini bukan pekerjaan tetap; bila syarat ini tidak terpenuhi, perjanjian demi hukum menjadi PKWTT (Ps. 59 ayat (2)–(3) UUK; Ps. 4 ayat (2) PP 35).

Jangka waktu. Sejak {tanggal_mulai} sampai {tanggal_selesai}. Jangka waktu termasuk perpanjangannya tidak melebihi 5 tahun (Ps. 8 ayat (1) PP 35).

Tanpa masa percobaan. Syarat masa percobaan dalam PKWT batal demi hukum (Ps. 58 UUK; Ps. 12 PP 35).

Upah. Upah per bulan Rp {upah_total}, terdiri dari upah pokok Rp {upah_pokok}, tunjangan tetap Rp {tunjangan_tetap}, dan tunjangan tidak tetap Rp {tunjangan_tidak_tetap}. Upah pokok paling sedikit 75% dari upah pokok ditambah tunjangan tetap (Ps. 94 UUK; Ps. 7 ayat (2)–(3) PP 36) dan tidak lebih rendah dari upah minimum (Ps. 88E ayat (2) UUK; Ps. 23 ayat (2)–(3) PP 36). Upah dibayar dalam rupiah (Ps. 54 PP 36) melalui bank (Ps. 57 ayat (2) PP 36) paling lambat tanggal {tanggal_pembayaran_upah} setiap bulan (Ps. 55 ayat (1) PP 36), disertai bukti pembayaran (Ps. 53 ayat (2) PP 36). Pemotongan upah hanya sesuai Ps. 65 PP 36. Keterlambatan dikenai denda tanpa menghapus kewajiban membayar (Ps. 61 PP 36). Pekerja berhak atas THR Keagamaan (Ps. 9 ayat (1) PP 36) yang dibayar paling lambat 7 hari sebelum hari raya (Ps. 9 ayat (2) PP 36).

Waktu kerja. 5 hari kerja, 8 jam sehari, 40 jam seminggu, 2 hari istirahat mingguan (Ps. 22 PP 35), pukul {jam_mulai}–{jam_selesai}, dengan istirahat antar jam kerja (Ps. 79 ayat (2) huruf a UUK).

Lembur. Hanya atas perintah tertulis Perusahaan dan persetujuan Pekerja, paling lama 4 jam sehari dan 18 jam seminggu (Ps. 78 ayat (1) UUK; Ps. 26 ayat (1) dan Ps. 28 ayat (1) PP 35). Upah lembur dibayar sebesar 1/173 upah sebulan dikali pengali Ps. 31 PP 35 (hari kerja: 1,5 kali untuk jam pertama dan 2 kali untuk jam berikutnya; hari istirahat atau libur resmi: 2, 3, dan 4 kali menurut jam kerjanya), disertai makanan dan minuman (Ps. 29 ayat (1) PP 35).

Cuti dan izin. Cuti tahunan 12 hari kerja setelah bekerja 12 bulan terus-menerus (Ps. 79 ayat (3) UUK). Izin berupah: menikah 3 hari; menikahkan, mengkhitankan, atau membaptiskan anak, istri melahirkan atau keguguran, dan kematian suami/istri, orang tua/mertua, atau anak/menantu masing-masing 2 hari; kematian anggota keluarga serumah 1 hari (Ps. 93 ayat (4) UU 13/2003; Ps. 41 ayat (3) PP 36). Upah tetap dibayar saat sakit (Ps. 93 ayat (3) UU 13/2003) dan pada hari pertama dan kedua haid bagi Pekerja perempuan yang nyeri haid (Ps. 81 ayat (1) UU 13/2003). Cuti melahirkan 3 sampai 6 bulan, dengan upah penuh 4 bulan pertama dan 75% 2 bulan berikutnya (Ps. 4 ayat (3) huruf a dan Ps. 5 ayat (2) UU 4/2024).

Jaminan sosial. Perusahaan mendaftarkan Pekerja pada BPJS Ketenagakerjaan (JKK, JKM, JHT, JP, JKP) dan BPJS Kesehatan sejak mulai bekerja (Ps. 14–15 UU 24/2011; Ps. 4 PP 44/2015; Ps. 2 PP 46/2015; Ps. 4 PP 45/2015; Ps. 5 PP 37/2021), serta memotong iuran bagian Pekerja dan menyetorkannya. Iuran: JHT Perusahaan 3,7% dan Pekerja 2% (Ps. 16 ayat (1) PP 46/2015); JP Perusahaan 2% dan Pekerja 1% (Ps. 28 ayat (3) PP 45/2015); JKK 0,10% dan JKM 0,20% ditanggung Perusahaan (Ps. 16A dan 18A PP 44/2015 jo. PP 49/2023); iuran JKP tidak dipungut dari Pekerja (Ps. 11 PP 37/2021 jo. PP 6/2025).

Uang kompensasi. Saat perjanjian berakhir, Perusahaan wajib memberikan uang kompensasi sebesar masa kerja (bulan) dibagi 12, dikali 1 bulan upah (Ps. 61A ayat (1) UUK; Ps. 15 ayat (1) dan Ps. 16 ayat (1) PP 35). Untuk perjanjian ini, masa kerja {masa_kerja_bulan} bulan menghasilkan uang kompensasi {kompensasi_bulan} bulan upah, yaitu Rp {nominal_kompensasi}. Pengakhiran sebelum waktunya mengikuti Ps. 17 PP 35.

Berakhirnya perjanjian. Perjanjian berakhir karena jangka waktu habis atau pekerjaan selesai, Pekerja meninggal, putusan pengadilan atau lembaga penyelesaian perselisihan hubungan industrial, atau keadaan tertentu yang tercantum dalam perjanjian ini (Ps. 61 ayat (1) UUK), dan tidak berakhir karena pengalihan perusahaan (Ps. 61 ayat (2)–(3) UUK). Perusahaan tidak mengakhiri hubungan kerja karena alasan yang dilarang Ps. 153 UUK.

Penutup. Perselisihan diselesaikan secara bipartit (Ps. 151 ayat (3) UUK), lalu melalui mekanisme penyelesaian perselisihan hubungan industrial di {kota_perselisihan} (Ps. 151 ayat (4) UUK). Ketentuan yang lebih rendah dari peraturan perundang-undangan tidak berlaku (Ps. 88A ayat (4)–(5) UUK). Perjanjian dibuat rangkap 2 bermeterai cukup, masing-masing pihak memegang 1 rangkap.

Perusahaan,

[TTD]

{nama_pejabat}
{jabatan_pejabat}

Pekerja,

[TTD]

{nama_pekerja}`;

/* ------------------------------------------------------------------ */
/* PKWTT                                                              */
/* ------------------------------------------------------------------ */

const PKWTT_FIELDS: TemplateField[] = [
  { key: 'nomor_perjanjian', label: 'Nomor perjanjian', tipe: 'text', wajib: true },
  { key: 'tanggal_perjanjian', label: 'Tanggal perjanjian', tipe: 'date', wajib: true },
  { key: 'kota_perjanjian', label: 'Kota perjanjian', tipe: 'text', wajib: true },
  { key: 'kota_perselisihan', label: 'Kota penyelesaian sengketa', tipe: 'text', wajib: false },
  ...KOP,
  { key: 'nama_wakil', label: 'Nama wakil perusahaan', tipe: 'text', wajib: true },
  { key: 'jabatan_wakil', label: 'Jabatan wakil', tipe: 'text', wajib: true },
  { key: 'nama_pekerja', label: 'Nama pekerja', tipe: 'text', wajib: true },
  { key: 'nik', label: 'NIK', tipe: 'text', wajib: true },
  { key: 'alamat_pekerja', label: 'Alamat pekerja', tipe: 'textarea', wajib: true },
  { key: 'tanggal_mulai', label: 'Tanggal mulai bekerja', tipe: 'date', wajib: true },
  { key: 'jabatan_pekerja', label: 'Jabatan pekerja', tipe: 'text', wajib: true },
  { key: 'unit_kerja', label: 'Unit/lokasi kerja', tipe: 'text', wajib: true },
  { key: 'uraian_pekerjaan', label: 'Uraian pekerjaan', tipe: 'textarea', wajib: true },
  { key: 'masa_percobaan_bulan', label: 'Masa percobaan (bulan)', tipe: 'number', wajib: false, bantuan: '0–3 bulan.' },
  { key: 'upah_pokok', label: 'Upah pokok (Rp)', tipe: 'number', wajib: true },
  { key: 'tunjangan_tetap', label: 'Tunjangan tetap (Rp)', tipe: 'number', wajib: false },
  { key: 'tunjangan_tidak_tetap', label: 'Tunjangan tidak tetap (Rp)', tipe: 'number', wajib: false },
  { key: 'tanggal_pembayaran_upah', label: 'Tanggal pembayaran upah', tipe: 'number', wajib: true },
  { key: 'jam_mulai', label: 'Jam mulai', tipe: 'text', wajib: true, placeholder: '08:00' },
  { key: 'jam_selesai', label: 'Jam selesai', tipe: 'text', wajib: true, placeholder: '16:00' },
  { key: 'usia_pensiun', label: 'Usia pensiun', tipe: 'number', wajib: true },
  { key: 'nama_pejabat', label: 'Nama penandatangan', tipe: 'text', wajib: true },
  { key: 'jabatan_pejabat', label: 'Jabatan penandatangan', tipe: 'text', wajib: true },
];

const renderPkwtt = (fakta: Record<string, string>): HasilTemplate => {
  const upah = upahTotal(fakta);
  const peta: Record<string, string> = {
    nomor_perjanjian: fakta.nomor_perjanjian ?? '',
    hari: fmtHari(fakta.tanggal_perjanjian ?? ''),
    tanggal_perjanjian: fmtTanggal(fakta.tanggal_perjanjian ?? ''),
    kota_perjanjian: fakta.kota_perjanjian ?? '',
    kota_perselisihan: fakta.kota_perselisihan || fakta.kota_perjanjian || '',
    nama_perusahaan: fakta.nama_perusahaan ?? '',
    alamat_perusahaan: fakta.alamat_perusahaan ?? '',
    telepon_perusahaan: fakta.telepon_perusahaan ?? '',
    nama_wakil: fakta.nama_wakil ?? '',
    jabatan_wakil: fakta.jabatan_wakil ?? '',
    nama_pekerja: fakta.nama_pekerja ?? '',
    nik: fakta.nik ?? '',
    alamat_pekerja: fakta.alamat_pekerja ?? '',
    tanggal_mulai: fmtTanggal(fakta.tanggal_mulai ?? ''),
    jabatan_pekerja: fakta.jabatan_pekerja ?? '',
    unit_kerja: fakta.unit_kerja ?? '',
    uraian_pekerjaan: fakta.uraian_pekerjaan ?? '',
    masa_percobaan_bulan: fakta.masa_percobaan_bulan || '0',
    upah_total: fmtRupiah(upah),
    upah_pokok: fmtRupiah(angka(fakta.upah_pokok)),
    tunjangan_tetap: fmtRupiah(angka(fakta.tunjangan_tetap)),
    tunjangan_tidak_tetap: fmtRupiah(angka(fakta.tunjangan_tidak_tetap)),
    tanggal_pembayaran_upah: fakta.tanggal_pembayaran_upah ?? '',
    jam_mulai: fakta.jam_mulai ?? '',
    jam_selesai: fakta.jam_selesai ?? '',
    usia_pensiun: fakta.usia_pensiun ?? '',
    nama_pejabat: fakta.nama_pejabat || fakta.nama_wakil || '',
    jabatan_pejabat: fakta.jabatan_pejabat || fakta.jabatan_wakil || '',
  };
  const teksDasar = isi(TEKS_PKWTT, peta).replace(/\s+$/, '');
  const pasal = [
    'Pasal 56 ayat (2) UU 6/2023',
    'Pasal 57 ayat (1) UU 6/2023',
    'Pasal 60 ayat (1) UU 13/2003',
    'Pasal 61 ayat (1) UU 6/2023',
  ];
  return { teks: `${teksDasar}\n\n${lampiranTeks(pasal)}`, pasal };
};

const TEKS_PKWTT = `PERJANJIAN KERJA WAKTU TIDAK TERTENTU (PKWTT)
Nomor: {nomor_perjanjian}

Pada hari ini, {hari}, tanggal {tanggal_perjanjian} di {kota_perjanjian}, {nama_perusahaan}, beralamat di {alamat_perusahaan}, diwakili oleh {nama_wakil} selaku {jabatan_wakil} ("Perusahaan"), dan {nama_pekerja}, NIK {nik}, beralamat di {alamat_pekerja} ("Pekerja"), sepakat membuat perjanjian kerja ini. Singkatan: UUK = UU 13/2003 sebagaimana diubah dengan UU 6/2023; PP 35 = PP 35/2021; PP 36 = PP 36/2021.

Bentuk dan sifat. Perjanjian ini tertulis dan berlaku sejak {tanggal_mulai} tanpa batas waktu tertentu untuk pekerjaan yang bersifat tetap (Ps. 59 ayat (2) UUK; Ps. 4 ayat (2) PP 35). Perjanjian yang bertentangan dengan syarat sah dapat dibatalkan atau batal demi hukum (Ps. 52 ayat (2)–(3) UU 13/2003) dan tidak dapat ditarik kembali kecuali atas kesepakatan kedua pihak (Ps. 55 UU 13/2003).

Jabatan. Pekerja dipekerjakan sebagai {jabatan_pekerja} di {unit_kerja} dengan tugas pokok {uraian_pekerjaan}.

Masa percobaan. Pekerja menjalani masa percobaan {masa_percobaan_bulan} bulan, paling lama 3 bulan, dengan upah tidak lebih rendah dari upah minimum (Ps. 60 ayat (1)–(2) UU 13/2003); setelah dinyatakan lulus, Pekerja menjadi Pekerja tetap.

Upah. Upah per bulan Rp {upah_total}, terdiri dari upah pokok Rp {upah_pokok}, tunjangan tetap Rp {tunjangan_tetap}, dan tunjangan tidak tetap Rp {tunjangan_tidak_tetap}. Upah pokok paling sedikit 75% dari upah pokok ditambah tunjangan tetap (Ps. 94 UUK; Ps. 7 ayat (2)–(3) PP 36) dan tidak lebih rendah dari upah minimum (Ps. 88E ayat (2) UUK; Ps. 23 ayat (2)–(3) PP 36). Upah dibayar dalam rupiah (Ps. 54 PP 36) melalui bank (Ps. 57 ayat (2) PP 36) paling lambat tanggal {tanggal_pembayaran_upah} setiap bulan (Ps. 55 ayat (1) PP 36), disertai bukti pembayaran (Ps. 53 ayat (2) PP 36). Pemotongan upah hanya sesuai Ps. 65 PP 36. Keterlambatan dikenai denda tanpa menghapus kewajiban membayar (Ps. 61 PP 36). Pekerja berhak atas THR Keagamaan (Ps. 9 ayat (1) PP 36) yang dibayar paling lambat 7 hari sebelum hari raya (Ps. 9 ayat (2) PP 36).

Waktu kerja. 5 hari kerja, 8 jam sehari, 40 jam seminggu, 2 hari istirahat mingguan (Ps. 22 PP 35), pukul {jam_mulai}–{jam_selesai}, dengan istirahat antar jam kerja (Ps. 79 ayat (2) huruf a UUK).

Lembur. Hanya atas perintah tertulis Perusahaan dan persetujuan Pekerja, paling lama 4 jam sehari dan 18 jam seminggu (Ps. 78 ayat (1) UUK; Ps. 26 ayat (1) dan Ps. 28 ayat (1) PP 35). Upah lembur dibayar sebesar 1/173 upah sebulan dikali pengali Ps. 31 PP 35 (hari kerja: 1,5 kali untuk jam pertama dan 2 kali untuk jam berikutnya; hari istirahat atau libur resmi: 2, 3, dan 4 kali menurut jam kerjanya), disertai makanan dan minuman (Ps. 29 ayat (1) PP 35).

Cuti dan izin. Cuti tahunan 12 hari kerja setelah bekerja 12 bulan terus-menerus (Ps. 79 ayat (3) UUK). Izin berupah: menikah 3 hari; menikahkan, mengkhitankan, atau membaptiskan anak, istri melahirkan atau keguguran, dan kematian suami/istri, orang tua/mertua, atau anak/menantu masing-masing 2 hari; kematian anggota keluarga serumah 1 hari (Ps. 93 ayat (4) UU 13/2003; Ps. 41 ayat (3) PP 36). Upah tetap dibayar saat sakit (Ps. 93 ayat (3) UU 13/2003) dan pada hari pertama dan kedua haid bagi Pekerja perempuan yang nyeri haid (Ps. 81 ayat (1) UU 13/2003). Cuti melahirkan 3 sampai 6 bulan, dengan upah penuh 4 bulan pertama dan 75% 2 bulan berikutnya (Ps. 4 ayat (3) huruf a dan Ps. 5 ayat (2) UU 4/2024).

Jaminan sosial. Perusahaan mendaftarkan Pekerja pada BPJS Ketenagakerjaan (JKK, JKM, JHT, JP, JKP) dan BPJS Kesehatan sejak mulai bekerja (Ps. 14–15 UU 24/2011; Ps. 4 PP 44/2015; Ps. 2 PP 46/2015; Ps. 4 PP 45/2015; Ps. 5 PP 37/2021), serta memotong iuran bagian Pekerja dan menyetorkannya. Iuran: JHT Perusahaan 3,7% dan Pekerja 2% (Ps. 16 ayat (1) PP 46/2015); JP Perusahaan 2% dan Pekerja 1% (Ps. 28 ayat (3) PP 45/2015); JKK 0,10%–1,60% sesuai tingkat risiko dan JKM 0,20% ditanggung Perusahaan (Ps. 16A dan 18A PP 44/2015 jo. PP 49/2023); iuran JKP tidak dipungut dari Pekerja (Ps. 11 PP 37/2021 jo. PP 6/2025).

Pemutusan hubungan kerja (PHK). Kedua pihak berupaya mencegah PHK (Ps. 151 ayat (1) UUK). Perusahaan tidak melakukan PHK karena alasan yang dilarang (Ps. 153 UUK; Ps. 5 ayat (1) UU 4/2024) dan memberitahukan maksud dan alasan PHK secara tertulis (Ps. 151 ayat (2) UUK; Ps. 37 ayat (3) PP 35). Bila Pekerja menolak, dilakukan perundingan bipartit (Ps. 151 ayat (3) UUK; Ps. 39 PP 35), lalu mekanisme penyelesaian perselisihan hubungan industrial (Ps. 151 ayat (4) UUK) di {kota_perselisihan}; selama proses itu kedua pihak tetap menjalankan kewajibannya dan skorsing tetap dibayar upah (Ps. 157A UUK). Pekerja yang di-PHK berhak atas uang pesangon, uang penghargaan masa kerja, dan uang penggantian hak sesuai alasan PHK (Ps. 156 ayat (1) UUK; Ps. 40 dan Ps. 41–57 PP 35). Pekerja yang memenuhi syarat berhak atas manfaat JKP (Ps. 46A UUK).

Pengunduran diri, pensiun, dan meninggal dunia. Pekerja yang mengundurkan diri memberitahukan secara tertulis paling lambat 30 hari sebelumnya dan berhak atas uang penggantian hak dan uang pisah (Ps. 50 PP 35). PHK karena pelanggaran didahului surat peringatan, kecuali pelanggaran bersifat mendesak (Ps. 52 PP 35). Hubungan kerja berakhir saat Pekerja pensiun pada usia {usia_pensiun} tahun dengan hak menurut Ps. 56 PP 35, atau saat Pekerja meninggal dunia dengan hak ahli waris menurut Ps. 57 PP 35 dan Ps. 61 ayat (4)–(5) UUK.

Penutup. Perselisihan diselesaikan sesuai Ps. 151 ayat (3)–(4) UUK. Ketentuan yang lebih rendah dari peraturan perundang-undangan tidak berlaku (Ps. 88A ayat (4)–(5) UUK). Perjanjian dibuat rangkap 2 bermeterai cukup, masing-masing pihak memegang 1 rangkap.

Perusahaan,

[TTD]

{nama_pejabat}
{jabatan_pejabat}

Pekerja,

[TTD]

{nama_pekerja}`;

/* ------------------------------------------------------------------ */
/* Validasi                                                            */
/* ------------------------------------------------------------------ */

const validasiPhk = (fakta: Record<string, string>): string[] => {
  const pesan: string[] = [];
  if (fakta.tanggal_surat && fakta.tanggal_efektif && fakta.tanggal_efektif < fakta.tanggal_surat) {
    pesan.push('Tanggal efektif PHK tidak boleh sebelum tanggal surat.');
  }
  if (angka(fakta.masa_kerja_bulan) < 0) pesan.push('Masa kerja tidak valid.');
  if (angka(fakta.upah_bulanan) <= 0) pesan.push('Upah bulanan harus lebih dari 0.');
  return pesan;
};

const validasiCuti = (fakta: Record<string, string>): string[] => {
  const c = hitungCuti(fakta);
  const pesan: string[] = [];
  const batas: Record<string, number> = {
    tahunan: 12,
    haid: 2,
    menikah: 3,
    keluarga: 2,
    kematian: 1,
    keguguran: 45,
  };
  if (c.jenis === 'melahirkan') {
    if (c.lama < 3 || c.lama > 6) pesan.push('Cuti melahirkan 3–6 bulan.');
  } else if (batas[c.jenis] && c.lama > batas[c.jenis]) {
    pesan.push(`Cuti ${c.jenis} paling lama ${batas[c.jenis]} hari.`);
  }
  if (c.jenis === 'tahunan' && angka(fakta.masa_kerja_bulan) < 12) {
    pesan.push('Cuti tahunan baru berhak setelah 12 bulan bekerja.');
  }
  if (c.mulai && c.selesai && c.selesai < c.mulai) {
    pesan.push('Tanggal selesai tidak valid.');
  }
  return pesan;
};

const validasiPkwt = (fakta: Record<string, string>): string[] => {
  const pesan: string[] = [];
  if (fakta.tanggal_mulai && fakta.tanggal_selesai && fakta.tanggal_selesai <= fakta.tanggal_mulai) {
    pesan.push('Tanggal selesai harus setelah tanggal mulai.');
  }
  const masa = masaKerjaPkwt(fakta);
  if (masa > 60) pesan.push('Jangka waktu PKWT tidak boleh melebihi 60 bulan.');
  const pokok = angka(fakta.upah_pokok);
  const tetap = angka(fakta.tunjangan_tetap);
  if (pokok > 0 && pokok < 0.75 * (pokok + tetap)) {
    pesan.push('Upah pokok minimal 75% dari upah pokok + tunjangan tetap.');
  }
  return pesan;
};

const validasiPkwtt = (fakta: Record<string, string>): string[] => {
  const pesan: string[] = [];
  const percobaan = angka(fakta.masa_percobaan_bulan);
  if (percobaan > 3) pesan.push('Masa percobaan paling lama 3 bulan.');
  const pokok = angka(fakta.upah_pokok);
  const tetap = angka(fakta.tunjangan_tetap);
  if (pokok > 0 && pokok < 0.75 * (pokok + tetap)) {
    pesan.push('Upah pokok minimal 75% dari upah pokok + tunjangan tetap.');
  }
  return pesan;
};

/* ------------------------------------------------------------------ */
/* Peraturan Perusahaan                                                */
/* ------------------------------------------------------------------ */

const PP_FIELDS: TemplateField[] = [
  { key: 'nama_perusahaan', label: 'Nama perusahaan', tipe: 'text', wajib: true },
  { key: 'nomor_peraturan', label: 'Nomor peraturan', tipe: 'text', wajib: true },
  { key: 'tanggal_berlaku', label: 'Tanggal berlaku', tipe: 'date', wajib: true },
  { key: 'jam_mulai', label: 'Jam mulai kerja', tipe: 'text', wajib: true, placeholder: '08:00' },
  { key: 'jam_selesai', label: 'Jam selesai kerja', tipe: 'text', wajib: true, placeholder: '16:00' },
  { key: 'hari_libur', label: 'Hari libur resmi', tipe: 'text', wajib: false, bantuan: 'Default: mengikuti ketetapan pemerintah.' },
  { key: 'jabatan_dikecualikan', label: 'Jabatan dikecualikan dari lembur', tipe: 'text', wajib: false, bantuan: 'Default: tidak ada.' },
  { key: 'peraturan_lain', label: 'Larangan tambahan', tipe: 'textarea', wajib: false, bantuan: 'Default: tidak ada ketentuan tambahan.' },
  { key: 'masa_berlaku', label: 'Masa berlaku', tipe: 'text', wajib: false, bantuan: 'Default: selama belum diubah.' },
  { key: 'kota', label: 'Kota', tipe: 'text', wajib: true },
  { key: 'tanggal', label: 'Tanggal surat', tipe: 'date', wajib: true },
  { key: 'nama_pimpinan', label: 'Nama pimpinan', tipe: 'text', wajib: true },
  { key: 'jabatan', label: 'Jabatan pimpinan', tipe: 'text', wajib: true },
];

const renderPp = (fakta: Record<string, string>): HasilTemplate => {
  const peta: Record<string, string> = {
    nama_perusahaan: fakta.nama_perusahaan ?? '',
    nomor_peraturan: fakta.nomor_peraturan ?? '',
    tanggal_berlaku: fmtTanggal(fakta.tanggal_berlaku ?? ''),
    jam_mulai: fakta.jam_mulai ?? '',
    jam_selesai: fakta.jam_selesai ?? '',
    hari_libur: fakta.hari_libur?.trim() || 'mengikuti ketetapan pemerintah',
    jabatan_dikecualikan: fakta.jabatan_dikecualikan?.trim() || 'tidak ada',
    peraturan_lain: fakta.peraturan_lain?.trim() || 'tidak ada ketentuan tambahan',
    masa_berlaku: fakta.masa_berlaku?.trim() || 'selama belum diubah',
    kota: fakta.kota ?? '',
    tanggal: fmtTanggal(fakta.tanggal ?? ''),
    nama_pimpinan: fakta.nama_pimpinan ?? '',
    jabatan: fakta.jabatan ?? '',
  };
  const teksDasar = isi(TEKS_PP, peta).replace(/\s+$/, '');
  const pasal = [
    'Pasal 21 ayat (2) PP 35/2021',
    'Pasal 22 PP 35/2021',
    'Pasal 79 ayat (2) huruf a UU 13/2003',
    'Pasal 78 ayat (1) UU 13/2003',
    'Pasal 26 ayat (1) PP 35/2021',
    'Pasal 28 ayat (1) PP 35/2021',
    'Pasal 29 ayat (1) PP 35/2021',
    'Pasal 27 ayat (5) PP 35/2021',
    'Pasal 85 ayat (2)–(3) UU 13/2003',
    'Pasal 14–15 UU 24/2011',
  ];
  return { teks: `${teksDasar}\n\n${lampiranTeks(pasal)}`, pasal };
};

const TEKS_PP = `PERATURAN PERUSAHAAN
{nama_perusahaan}
Nomor: {nomor_peraturan}

Ruang lingkup. Peraturan ini berlaku bagi seluruh pekerja {nama_perusahaan} ("Perusahaan") sejak {tanggal_berlaku}. Singkatan: UUK = UU 13/2003 sebagaimana diubah dengan UU 6/2023; PP 35 = PP 35/2021; PP 36 = PP 36/2021. Ketentuan peraturan ini tidak boleh lebih rendah dari peraturan perundang-undangan. Perubahan peraturan diumumkan tertulis kepada pekerja.

Waktu kerja. 5 hari kerja, 8 jam sehari, 40 jam seminggu, 2 hari istirahat mingguan (Ps. 21 ayat (2) dan Ps. 22 PP 35), pukul {jam_mulai}–{jam_selesai}, dengan istirahat antar jam kerja (Ps. 79 ayat (2) huruf a UUK). Hari libur resmi {hari_libur}; bekerja pada hari libur resmi dibayar upah lembur (Ps. 85 ayat (2)–(3) UU 13/2003).

Lembur. Hanya atas perintah tertulis Perusahaan dan persetujuan pekerja, paling lama 4 jam sehari dan 18 jam seminggu (Ps. 78 ayat (1) UUK; Ps. 26 ayat (1) dan Ps. 28 ayat (1) PP 35). Upah lembur sebesar 1/173 upah sebulan dikali pengali Ps. 31 PP 35 (hari kerja: 1,5 kali jam pertama dan 2 kali jam berikutnya; hari istirahat atau libur resmi: 2, 3, dan 4 kali menurut jam kerjanya), disertai makanan dan minuman (Ps. 29 ayat (1) PP 35). Jabatan yang dikecualikan: {jabatan_dikecualikan}.

Jaminan sosial. Perusahaan mendaftarkan pekerja pada BPJS Ketenagakerjaan (JKK, JKM, JHT, JP, JKP) dan BPJS Kesehatan sejak mulai bekerja (Ps. 14–15 UU 24/2011; Ps. 4 PP 44/2015; Ps. 2 PP 46/2015; Ps. 4 PP 45/2015; Ps. 5 PP 37/2021), memotong iuran bagian pekerja, dan menyetorkannya.

Tata tertib. Pekerja wajib melaksanakan tugas dengan jujur dan tepat waktu, menaati perintah kerja yang sah, menjaga rahasia dan aset Perusahaan, serta bersikap sopan tanpa diskriminasi, pelecehan, atau kekerasan. Dilarang: {peraturan_lain}.

Sanksi disiplin. Pelanggaran dikenai surat peringatan pertama, kedua, dan ketiga, masing-masing berlaku 6 bulan, yang dijatuhkan secara bertahap kecuali pelanggaran bersifat mendesak. Denda hanya dikenakan atas pelanggaran yang diatur tertulis, dalam batas Ps. 59 ayat (1) PP 36 dan Ps. 88A ayat (7) UUK. Pekerja diberi kesempatan membela diri sebelum sanksi dijatuhkan.

Penutup. Keluhan pekerja diselesaikan lebih dulu secara musyawarah dengan atasan dan bagian SDM. Peraturan ini berlaku {masa_berlaku} sejak {tanggal_berlaku} dan diberitahukan serta dibagikan kepada seluruh pekerja.

{kota}, {tanggal}
{nama_perusahaan}

[TTD]

{nama_pimpinan}, {jabatan}`;

/* ------------------------------------------------------------------ */
/* Upah                                                               */
/* ------------------------------------------------------------------ */

const UPAH_KOP: TemplateField[] = [
  { key: 'nama_perusahaan', label: 'Nama perusahaan', tipe: 'text', wajib: true },
  { key: 'alamat_perusahaan', label: 'Alamat perusahaan', tipe: 'textarea', wajib: true },
  { key: 'kontak_perusahaan', label: 'Kontak perusahaan', tipe: 'text', wajib: false },
];

const UPAH_PEKAJA: TemplateField[] = [
  { key: 'nama_pekerja', label: 'Nama pekerja', tipe: 'text', wajib: true },
  { key: 'nik_pekerja', label: 'NIK pekerja', tipe: 'text', wajib: true },
  { key: 'jabatan_pekerja', label: 'Jabatan pekerja', tipe: 'text', wajib: true },
  { key: 'tanggal_mulai_kerja', label: 'Tanggal mulai bekerja', tipe: 'date', wajib: true },
];

const UPAH_BERSAMA: TemplateField[] = [
  ...UPAH_KOP,
  { key: 'nomor_surat', label: 'Nomor surat', tipe: 'text', wajib: true },
  { key: 'nama_penandatangan', label: 'Nama penandatangan', tipe: 'text', wajib: true },
  { key: 'jabatan_penandatangan', label: 'Jabatan penandatangan', tipe: 'text', wajib: true },
  ...UPAH_PEKAJA,
  { key: 'upah_minimum', label: 'UMP/UMK setempat (opsional)', tipe: 'number', wajib: false, bantuan: 'Isi untuk memeriksa batas upah minimum.' },
  { key: 'tanggal_berlaku', label: 'Tanggal berlaku', tipe: 'date', wajib: true },
  { key: 'tempat', label: 'Tempat', tipe: 'text', wajib: true },
  { key: 'tanggal_surat', label: 'Tanggal surat', tipe: 'date', wajib: true },
];

const UPAH_PENETAPAN: TemplateField[] = [
  ...UPAH_BERSAMA,
  { key: 'status_pekerja', label: 'Status hubungan kerja', tipe: 'select', wajib: true, pilihan: [
    { nilai: 'PKWT', label: 'PKWT' },
    { nilai: 'PKWTT', label: 'PKWTT' },
    { nilai: 'Harian Lepas', label: 'Harian Lepas' },
    { nilai: 'Borongan', label: 'Borongan' },
  ] },
  { key: 'gaji_pokok', label: 'Gaji pokok (Rp)', tipe: 'number', wajib: true },
  { key: 'tunjangan_tetap', label: 'Tunjangan tetap (Rp)', tipe: 'number', wajib: false },
  { key: 'tunjangan_tidak_tetap', label: 'Tunjangan tidak tetap (Rp)', tipe: 'number', wajib: false },
];

const UPAH_PENYESUAIAN: TemplateField[] = [
  ...UPAH_BERSAMA,
  { key: 'dasar_penyesuaian', label: 'Dasar penyesuaian', tipe: 'select', wajib: true, pilihan: [
    { nilai: 'Peninjauan berkala', label: 'Peninjauan berkala' },
    { nilai: 'Kenaikan upah minimum', label: 'Kenaikan upah minimum' },
    { nilai: 'Promosi/jabatan', label: 'Promosi/jabatan' },
    { nilai: 'Kesepakatan', label: 'Kesepakatan' },
    { nilai: 'Lainnya', label: 'Lainnya' },
  ] },
  { key: 'keterangan_penyesuaian', label: 'Keterangan penyesuaian', tipe: 'textarea', wajib: false },
  { key: 'gaji_pokok_lama', label: 'Gaji pokok lama (Rp)', tipe: 'number', wajib: true },
  { key: 'tunjangan_tetap_lama', label: 'Tunjangan tetap lama (Rp)', tipe: 'number', wajib: false },
  { key: 'tunjangan_tidak_tetap_lama', label: 'Tunjangan tidak tetap lama (Rp)', tipe: 'number', wajib: false },
  { key: 'gaji_pokok', label: 'Gaji pokok baru (Rp)', tipe: 'number', wajib: true },
  { key: 'tunjangan_tetap', label: 'Tunjangan tetap baru (Rp)', tipe: 'number', wajib: false },
  { key: 'tunjangan_tidak_tetap', label: 'Tunjangan tidak tetap baru (Rp)', tipe: 'number', wajib: false },
];

const totalUpah = (pokok: string, tetap: string, tidakTetap: string): number =>
  angka(pokok) + angka(tetap) + angka(tidakTetap);

const hasilValidasiUpah = (fakta: Record<string, string>, total: number): string => {
  const pokok = angka(fakta.gaji_pokok);
  const tetap = angka(fakta.tunjangan_tetap);
  if (pokok > 0 && pokok < 0.75 * (pokok + tetap)) {
    return 'Tidak sesuai: upah pokok kurang dari 75% dari upah pokok + tunjangan tetap.';
  }
  const minimum = angka(fakta.upah_minimum);
  if (minimum > 0 && total < minimum) {
    return 'Tidak sesuai: total upah di bawah upah minimum yang berlaku.';
  }
  return 'Sesuai dengan ketentuan pengupahan yang berlaku.';
};

const pasalUpah = (): string[] => [
  'Pasal 88 ayat (1) UU 6/2023',
  'Pasal 88A ayat (1) UU 6/2023',
  'Pasal 88A ayat (3) UU 6/2023',
  'Pasal 88E ayat (2) UU 6/2023',
  'Pasal 94 UU 13/2003',
  'Pasal 7 ayat (2) PP 36/2021',
  'Pasal 23 ayat (2) PP 36/2021',
  'Pasal 65 PP 36/2021',
];

const renderPenetapanUpah = (fakta: Record<string, string>): HasilTemplate => {
  const total = totalUpah(fakta.gaji_pokok, fakta.tunjangan_tetap, fakta.tunjangan_tidak_tetap);
  const peta: Record<string, string> = {
    nama_perusahaan: fakta.nama_perusahaan ?? '',
    alamat_perusahaan: fakta.alamat_perusahaan ?? '',
    kontak_perusahaan: fakta.kontak_perusahaan ?? '',
    nomor_surat: fakta.nomor_surat ?? '',
    nama_penandatangan: fakta.nama_penandatangan ?? '',
    jabatan_penandatangan: fakta.jabatan_penandatangan ?? '',
    nama_pekerja: fakta.nama_pekerja ?? '',
    nik_pekerja: fakta.nik_pekerja ?? '',
    jabatan_pekerja: fakta.jabatan_pekerja ?? '',
    status_pekerja: fakta.status_pekerja ?? '',
    tanggal_mulai_kerja: fmtTanggal(fakta.tanggal_mulai_kerja ?? ''),
    gaji_pokok: fmtRupiah(angka(fakta.gaji_pokok)),
    tunjangan_tetap: fmtRupiah(angka(fakta.tunjangan_tetap)),
    tunjangan_tidak_tetap: fmtRupiah(angka(fakta.tunjangan_tidak_tetap)),
    total_upah: fmtRupiah(total),
    tanggal_berlaku: fmtTanggal(fakta.tanggal_berlaku ?? ''),
    hasil_validasi: hasilValidasiUpah(fakta, total),
    tempat: fakta.tempat ?? '',
    tanggal_surat: fmtTanggal(fakta.tanggal_surat ?? ''),
  };
  const teksDasar = isi(TEKS_PENETAPAN_UPAH, peta).replace(/\s+$/, '');
  const pasal = pasalUpah();
  return { teks: `${teksDasar}\n\n${lampiranTeks(pasal)}`, pasal };
};

const renderPenyesuaianUpah = (fakta: Record<string, string>): HasilTemplate => {
  const lama = totalUpah(
    fakta.gaji_pokok_lama,
    fakta.tunjangan_tetap_lama,
    fakta.tunjangan_tidak_tetap_lama,
  );
  const baru = totalUpah(fakta.gaji_pokok, fakta.tunjangan_tetap, fakta.tunjangan_tidak_tetap);
  const selisih = baru - lama;
  const persentase = lama > 0 ? (selisih / lama) * 100 : null;
  const masaKerja = selisihBulan(fakta.tanggal_mulai_kerja ?? '', fakta.tanggal_berlaku ?? '');
  const peta: Record<string, string> = {
    nama_perusahaan: fakta.nama_perusahaan ?? '',
    alamat_perusahaan: fakta.alamat_perusahaan ?? '',
    kontak_perusahaan: fakta.kontak_perusahaan ?? '',
    nomor_surat: fakta.nomor_surat ?? '',
    nama_penandatangan: fakta.nama_penandatangan ?? '',
    jabatan_penandatangan: fakta.jabatan_penandatangan ?? '',
    nama_pekerja: fakta.nama_pekerja ?? '',
    nik_pekerja: fakta.nik_pekerja ?? '',
    jabatan_pekerja: fakta.jabatan_pekerja ?? '',
    tanggal_mulai_kerja: fmtTanggal(fakta.tanggal_mulai_kerja ?? ''),
    masa_kerja: masaKerjaTeks(masaKerja),
    dasar_penyesuaian: fakta.dasar_penyesuaian ?? '',
    keterangan_penyesuaian: fakta.keterangan_penyesuaian || '-',
    gaji_pokok_lama: fmtRupiah(angka(fakta.gaji_pokok_lama)),
    tunjangan_tetap_lama: fmtRupiah(angka(fakta.tunjangan_tetap_lama)),
    tunjangan_tidak_tetap_lama: fmtRupiah(angka(fakta.tunjangan_tidak_tetap_lama)),
    gaji_pokok: fmtRupiah(angka(fakta.gaji_pokok)),
    tunjangan_tetap: fmtRupiah(angka(fakta.tunjangan_tetap)),
    tunjangan_tidak_tetap: fmtRupiah(angka(fakta.tunjangan_tidak_tetap)),
    total_upah_lama: fmtRupiah(lama),
    total_upah_baru: fmtRupiah(baru),
    selisih_upah: fmtRupiah(Math.abs(selisih)),
    persentase: persentase === null ? '-' : fmtDesimal(Math.abs(persentase)),
    tanggal_berlaku: fmtTanggal(fakta.tanggal_berlaku ?? ''),
    hasil_validasi: hasilValidasiUpah(fakta, baru),
    tempat: fakta.tempat ?? '',
    tanggal_surat: fmtTanggal(fakta.tanggal_surat ?? ''),
  };
  const teksDasar = isi(TEKS_PENYESUAIAN_UPAH, peta).replace(/\s+$/, '');
  const pasal = pasalUpah();
  return { teks: `${teksDasar}\n\n${lampiranTeks(pasal)}`, pasal };
};

const TEKS_PENETAPAN_UPAH = `{nama_perusahaan}
{alamat_perusahaan}
{kontak_perusahaan}

SURAT PENETAPAN UPAH
Nomor: {nomor_surat}

Yang bertanda tangan di bawah ini:
Nama: {nama_penandatangan}
Jabatan: {jabatan_penandatangan}

Dalam hal ini bertindak untuk dan atas nama {nama_perusahaan}, dengan ini menetapkan upah bagi pekerja berikut:
Nama: {nama_pekerja}
NIK: {nik_pekerja}
Jabatan: {jabatan_pekerja}
Status Hubungan Kerja: {status_pekerja}
Tanggal Mulai Bekerja: {tanggal_mulai_kerja}

Adapun besaran upah yang ditetapkan adalah sebagai berikut:
- Gaji Pokok: Rp{gaji_pokok}
- Tunjangan Tetap: Rp{tunjangan_tetap}
- Tunjangan Tidak Tetap: Rp{tunjangan_tidak_tetap}
- Total Upah: Rp{total_upah}

Penetapan upah tersebut berlaku mulai tanggal {tanggal_berlaku}.

Berdasarkan hasil pemeriksaan sistem, kesesuaian upah terhadap ketentuan pengupahan yang berlaku adalah: {hasil_validasi}.

Demikian surat penetapan upah ini dibuat untuk diketahui dan dilaksanakan sebagaimana mestinya.

{tempat}, {tanggal_surat}

Hormat kami,
{nama_perusahaan}

[TTD]

{nama_penandatangan}
{jabatan_penandatangan}`;

const TEKS_PENYESUAIAN_UPAH = `{nama_perusahaan}
{alamat_perusahaan}
{kontak_perusahaan}

SURAT PEMBERITAHUAN PENYESUAIAN UPAH
Nomor: {nomor_surat}

Yang bertanda tangan di bawah ini:
Nama: {nama_penandatangan}
Jabatan: {jabatan_penandatangan}

Dalam hal ini bertindak untuk dan atas nama {nama_perusahaan}, dengan ini memberitahukan penyesuaian upah terhadap pekerja berikut:
Nama: {nama_pekerja}
NIK: {nik_pekerja}
Jabatan: {jabatan_pekerja}
Tanggal Mulai Bekerja: {tanggal_mulai_kerja}
Masa Kerja: {masa_kerja}

Penyesuaian upah dilakukan berdasarkan pertimbangan berikut:
Dasar Penyesuaian: {dasar_penyesuaian}
Keterangan: {keterangan_penyesuaian}

Adapun rincian perubahan upah adalah sebagai berikut:
- Gaji Pokok: Rp{gaji_pokok_lama} → Rp{gaji_pokok}
- Tunjangan Tetap: Rp{tunjangan_tetap_lama} → Rp{tunjangan_tetap}
- Tunjangan Tidak Tetap: Rp{tunjangan_tidak_tetap_lama} → Rp{tunjangan_tidak_tetap}
- Total Upah: Rp{total_upah_lama} → Rp{total_upah_baru}

Dengan demikian, terdapat perubahan upah sebesar Rp{selisih_upah} atau {persentase}%.

Penyesuaian upah ini mulai berlaku pada tanggal {tanggal_berlaku}.

Berdasarkan hasil pemeriksaan sistem, kesesuaian upah setelah penyesuaian terhadap ketentuan pengupahan yang berlaku adalah: {hasil_validasi}.

Demikian surat pemberitahuan ini disampaikan untuk diketahui dan dilaksanakan sebagaimana mestinya.

{tempat}, {tanggal_surat}

Hormat kami,
{nama_perusahaan}

[TTD]

{nama_penandatangan}
{jabatan_penandatangan}`;

const validasiUpah = (fakta: Record<string, string>): string[] => {
  const pesan: string[] = [];
  if (angka(fakta.gaji_pokok) <= 0) pesan.push('Gaji pokok harus lebih dari 0.');
  if (fakta.upah_minimum && angka(fakta.upah_minimum) <= 0) {
    pesan.push('UMP/UMK harus lebih dari 0 bila diisi.');
  }
  return pesan;
};

const validasiPenyesuaian = (fakta: Record<string, string>): string[] => [
  ...validasiUpah(fakta),
  ...(angka(fakta.gaji_pokok_lama) <= 0 ? ['Gaji pokok lama harus lebih dari 0.'] : []),
];

/* ------------------------------------------------------------------ */
/* Registry                                                            */
/* ------------------------------------------------------------------ */

export const GRUP_TEMPLATE: Record<string, GrupTemplate> = {
  DokumenSuratPHK: {
    label: 'Surat PHK',
    varian: [
      {
        kode: 'surat_phk_pemberitahuan',
        label: 'Pemberitahuan',
        kopBaris: 3,
        judulBaris: 2,
        fields: PHK_BERSAMA,
        hitungTopik: 'PHK',
        inferFakta: (f) => {
          const upah = angka(f.upah_bulanan);
          const masa = angka(f.masa_kerja_bulan);
          if (!upah || !masa || !f.alasan_phk) return null;
          return { masaKerjaBulan: masa, upahBulanan: upah, alasanPHK: f.alasan_phk };
        },
        mapHasil: hitungPhk,
        render: renderPhk('pemberitahuan'),
        validasi: validasiPhk,
      },
      {
        kode: 'surat_phk_keputusan',
        label: 'Keputusan',
        kopBaris: 3,
        judulBaris: 2,
        fields: [...PHK_BERSAMA, ...PHK_KEPUTUSAN],
        hitungTopik: 'PHK',
        inferFakta: (f) => {
          const upah = angka(f.upah_bulanan);
          const masa = angka(f.masa_kerja_bulan);
          if (!upah || !masa || !f.alasan_phk) return null;
          return { masaKerjaBulan: masa, upahBulanan: upah, alasanPHK: f.alasan_phk };
        },
        mapHasil: hitungPhk,
        render: renderPhk('keputusan'),
        validasi: validasiPhk,
      },
    ],
  },
  DokumenSuratCuti: {
    label: 'Surat Cuti',
    varian: [
      {
        kode: 'surat_cuti_permohonan',
        label: 'Permohonan',
        kopBaris: 0,
        judulBaris: 1,
        fields: [
          { key: 'tempat', label: 'Tempat', tipe: 'text', wajib: true },
          { key: 'tanggal_surat', label: 'Tanggal surat', tipe: 'date', wajib: true },
          { key: 'jabatan_penyetuju', label: 'Jabatan penyetuju', tipe: 'text', wajib: true },
          { key: 'nama_perusahaan', label: 'Nama perusahaan', tipe: 'text', wajib: true },
          ...CUTI_INTI,
        ],
        render: renderCuti('permohonan'),
        validasi: validasiCuti,
      },
      {
        kode: 'surat_cuti_persetujuan',
        label: 'Persetujuan',
        kopBaris: 3,
        judulBaris: 2,
        fields: [
          ...KOP,
          { key: 'nomor_surat', label: 'Nomor surat', tipe: 'text', wajib: true },
          ...CUTI_INTI,
          { key: 'nama_pemberi_izin', label: 'Nama pemberi izin', tipe: 'text', wajib: true },
          { key: 'jabatan_pemberi_izin', label: 'Jabatan pemberi izin', tipe: 'text', wajib: true },
          { key: 'tempat', label: 'Kota/Kabupaten', tipe: 'text', wajib: true },
          { key: 'tanggal_surat', label: 'Tanggal surat', tipe: 'date', wajib: true },
        ],
        render: renderCuti('persetujuan'),
        validasi: validasiCuti,
      },
    ],
  },
  DokumenPKWT: {
    label: 'PKWT',
    varian: [
      {
        kode: 'perjanjian_pkwt',
        label: 'PKWT',
        kopBaris: 0,
        judulBaris: 2,
        fields: PKWT_FIELDS,
        hitungTopik: 'PKWT',
        inferFakta: (f) => {
          const upah = upahTotal(f);
          const masa = masaKerjaPkwt(f);
          if (!upah || !masa) return null;
          return { masaKerjaBulan: masa, upahBulanan: upah };
        },
        mapHasil: hitungPkwt,
        render: renderPkwt,
        validasi: validasiPkwt,
      },
    ],
  },
  DokumenPKWTT: {
    label: 'PKWTT',
    varian: [
      {
        kode: 'perjanjian_pkwtt',
        label: 'PKWTT',
        kopBaris: 0,
        judulBaris: 2,
        fields: PKWTT_FIELDS,
        render: renderPkwtt,
        validasi: validasiPkwtt,
      },
    ],
  },
  DokumenPeraturanPerusahaan: {
    label: 'Peraturan Perusahaan',
    varian: [
      {
        kode: 'peraturan_perusahaan_draf',
        label: 'Peraturan Perusahaan',
        kopBaris: 0,
        judulBaris: 3,
        fields: PP_FIELDS,
        render: renderPp,
      },
    ],
  },
  DokumenSlipUpah: {
    label: 'Upah',
    varian: [
      {
        kode: 'surat_penetapan_upah',
        label: 'Penetapan',
        kopBaris: 3,
        judulBaris: 2,
        fields: UPAH_PENETAPAN,
        render: renderPenetapanUpah,
        validasi: validasiUpah,
      },
      {
        kode: 'surat_penyesuaian_upah',
        label: 'Penyesuaian',
        kopBaris: 3,
        judulBaris: 2,
        fields: UPAH_PENYESUAIAN,
        render: renderPenyesuaianUpah,
        validasi: validasiPenyesuaian,
      },
    ],
  },
};

/* ------------------------------------------------------------------ */
/* Helper publik                                                       */
/* ------------------------------------------------------------------ */

export function punyaTemplate(presetId: string): boolean {
  return Boolean(GRUP_TEMPLATE[presetId]);
}

export function grupTemplate(presetId: string): GrupTemplate | undefined {
  return GRUP_TEMPLATE[presetId];
}

export function defTemplate(presetId: string, kode?: string): TemplateDef | undefined {
  const grup = GRUP_TEMPLATE[presetId];
  if (!grup) return undefined;
  return grup.varian.find((v) => v.kode === kode) ?? grup.varian[0];
}

export function judulTemplate(
  preset: DokumenPreset,
  fakta: Record<string, string>,
  def: TemplateDef,
): string {
  const nama = (
    fakta.nama_pekerja ||
    fakta.nama_pemohon ||
    fakta.nama_perusahaan ||
    ''
  ).trim();
  const dasar =
    preset.id === 'DokumenSuratPHK'
      ? 'Surat PHK'
      : preset.id === 'DokumenSuratCuti'
        ? 'Cuti'
        : preset.id === 'DokumenPeraturanPerusahaan'
          ? 'Peraturan Perusahaan'
          : def.label;
  return nama ? `${dasar} — ${nama}` : preset.nama;
}

/** Nama tampilan kartu (katalog masih memakai "Slip Upah"). */
export function namaTampil(preset: DokumenPreset): string {
  return preset.id === 'DokumenSlipUpah' ? 'Upah' : preset.nama;
}

export function deskripsiTampil(preset: DokumenPreset): string | null {
  if (preset.id === 'DokumenSlipUpah') {
    return 'Surat penetapan dan penyesuaian upah pekerja';
  }
  return preset.deskripsi ?? null;
}

function lampiranTeks(pasal: string[]): string {
  return [
    'LAMPIRAN — DASAR HUKUM',
    ...pasal.map((item, index) => `${index + 1}. ${item}`),
  ].join('\n');
}

const escapeHtml = (teks: string): string =>
  teks
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/** Buka jendela cetak A4; user memilih "Save as PDF". */
export function cetakSurat(teks: string, def: TemplateDef): void {
  const win = window.open('', '_blank', 'width=900,height=800');
  if (!win) return;

  const lines = teks.split('\n');
  const kop = def.kopBaris > 0 ? lines.slice(0, def.kopBaris) : [];
  let sisa = lines.slice(def.kopBaris);
  while (sisa.length > 0 && sisa[0].trim() === '') sisa.shift();
  const judul = sisa.slice(0, def.judulBaris);
  const badan = sisa.slice(def.judulBaris);
  const idx = badan.findIndex((baris) => baris.trim().startsWith('LAMPIRAN'));
  const isiBadan = idx >= 0 ? badan.slice(0, idx) : badan;
  const lampiran = idx >= 0 ? badan.slice(idx) : [];

  const kopHtml = kop.length
    ? `<div class="kop"><div class="kop-nama">${escapeHtml(kop[0] ?? '')}</div>${kop
        .slice(1)
        .map((baris) => `<div>${escapeHtml(baris)}</div>`)
        .join('')}</div>`
    : '';
  const judulHtml = judul.length
    ? `<div class="judul">${judul
        .map((baris, i) => `<div class="${i === 0 ? 'judul-utama' : ''}">${escapeHtml(baris)}</div>`)
        .join('')}</div>`
    : '';
  const badanHtml = `<div class="badan">${escapeHtml(isiBadan.join('\n'))}</div>`;
  const lampiranHtml = lampiran.length
    ? `<div class="lampiran">${escapeHtml(lampiran.join('\n'))}</div>`
    : '';

  win.document.open();
  win.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8">
<title>Surat</title>
<style>
  @page { size: A4; margin: 2cm; }
  body { font-family: "Times New Roman", Times, serif; font-size: 12pt; line-height: 1.5; color: #000; }
  .kop { text-align: center; margin-bottom: 4px; }
  .kop-nama { font-weight: bold; font-size: 14pt; }
  .judul { text-align: center; margin: 10px 0 4px; }
  .judul-utama { font-weight: bold; font-size: 13pt; text-transform: uppercase; }
  hr { border: 0; border-top: 1.5px solid #000; margin: 8px 0 16px; }
  .badan { white-space: pre-wrap; text-align: justify; }
  .lampiran { page-break-before: always; white-space: pre-wrap; }
</style></head><body>
${kopHtml}
${kopHtml ? '<hr>' : ''}
${judulHtml}
${!kopHtml && judulHtml ? '<hr>' : ''}
${badanHtml}
${lampiranHtml}
<script>window.onload=function(){window.print();}<\/script>
</body></html>`);
  win.document.close();
  win.focus();
}


