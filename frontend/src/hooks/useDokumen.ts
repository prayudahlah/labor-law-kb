import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  daftarDokumen,
  daftarTemplate,
  detailTemplate,
  ketentuanDokumen,
  susunDokumen,
} from '../services/dokumenService';
import { faktaTerpilih, kunciFakta } from '../lib/dokumenForm';
import {
  buatModel,
  serialisasiMarkdown,
  type ModelDokumen,
} from '../lib/komposisiDokumen';
import type {
  ButirKetentuan,
  DokumenPreset,
  DokumenResponse,
  DokumenTemplateDetail,
  DokumenTemplateRingkas,
} from '../types/api';

/** Ambil `detail` dari galat backend (bentuk FastAPI/Spring yang sama). */
function pesanGalat(err: unknown): string {
  const e = err as { message?: string; detail?: unknown } | null;
  if (e && typeof e.detail === 'string' && e.detail.trim()) return e.detail;
  if (e && Array.isArray(e.detail)) {
    const pesan = e.detail
      .map((item) =>
        item && typeof item === 'object' && 'msg' in item
          ? String((item as { msg?: unknown }).msg ?? '')
          : '',
      )
      .filter(Boolean);
    if (pesan.length > 0) return pesan.join('; ');
  }
  return e?.message ?? 'Terjadi kesalahan.';
}

/**
 * State mode Asistensi Dokumen: preset ontology, varian template, rujukan
 * pasal, isian fakta, dan draf yang sudah tersusun.
 */
export function useDokumen() {
  /** Id sesi kerja dokumen — stabil saat reload, diperbarui oleh New Chat. */
  const [sesiKerja, setSesiKerja] = useState<string>(() => {
    try {
      const tersimpan = window.sessionStorage.getItem('lawkb.sesiDokumen.v1');
      if (tersimpan) return tersimpan;
    } catch {
      /* sessionStorage tidak tersedia */
    }
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  });

  useEffect(() => {
    try {
      window.sessionStorage.setItem('lawkb.sesiDokumen.v1', sesiKerja);
    } catch {
      /* abaikan */
    }
  }, [sesiKerja]);

  const [presets, setPresets] = useState<DokumenPreset[]>([]);
  const [loadingPresets, setLoadingPresets] = useState(true);
  const [presetsError, setPresetsError] = useState<string | null>(null);

  const [templates, setTemplates] = useState<DokumenTemplateRingkas[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [templatesError, setTemplatesError] = useState<string | null>(null);

  const [preset, setPreset] = useState<DokumenPreset | null>(null);
  const [butir, setButir] = useState<ButirKetentuan[]>([]);
  const [loadingButir, setLoadingButir] = useState(false);
  const [butirError, setButirError] = useState<string | null>(null);

  const [templateKode, setTemplateKode] = useState<string | null>(null);
  const [templateDetail, setTemplateDetail] = useState<DokumenTemplateDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailVersi, setDetailVersi] = useState(0);

  const [fakta, setFakta] = useState<Record<string, unknown>>({});
  const [faktaTerakhir, setFaktaTerakhir] = useState<Record<string, unknown> | null>(null);
  const [draf, setDraf] = useState<DokumenResponse | null>(null);
  const [modelDokumen, setModelDokumen] = useState<ModelDokumen | null>(null);
  const [perusahaan, setPerusahaan] = useState<Record<string, string> | null>(null);
  const [loadingDraf, setLoadingDraf] = useState(false);
  const [drafError, setDrafError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [ringkasan, setRingkasan] = useState<string | null>(null);
  const [ringkasanTampil, setRingkasanTampil] = useState(false);
  const [ringkasanAwal, setRingkasanAwal] = useState<string | null>(null);
  const [ringkasanDasar, setRingkasanDasar] = useState('');
  const [judul, setJudul] = useState('');
  /** Header (judul + jenis dokumen) ditampilkan di draf dokumen manual. */
  const [headerAktif, setHeaderAktif] = useState(false);
  /** Teks draf yang ditulis user di editor. */
  const [drafTeks, setDrafTeks] = useState('');

  /** Menaikkan nomor ini membatalkan respons generate yang sudah basi. */
  const generasi = useRef(0);
  const cacheDetail = useRef(new Map<string, DokumenTemplateDetail>());
  const cacheButir = useRef(new Map<string, ButirKetentuan[]>());

  const variants = useMemo(
    () => (preset ? templates.filter((item) => item.preset === preset.id) : []),
    [preset, templates],
  );
  const templateAktif = useMemo(
    () => templates.find((item) => item.kode === templateKode) ?? null,
    [templates, templateKode],
  );
  const faktaSaatIni = useMemo(
    () => (templateDetail ? faktaTerpilih(templateDetail, fakta) : {}),
    [templateDetail, fakta],
  );
  const faktaBerubah =
    Boolean(draf && faktaTerakhir) &&
    kunciFakta(faktaSaatIni) !== kunciFakta(faktaTerakhir ?? {});
  const tanpaSnapshot = Boolean(draf && !faktaTerakhir);

  useEffect(() => {
    let hidup = true;
    setLoadingPresets(true);
    daftarDokumen()
      .then((list) => {
        if (hidup) setPresets(list);
      })
      .catch((err) => {
        if (hidup) setPresetsError(pesanGalat(err));
      })
      .finally(() => {
        if (hidup) setLoadingPresets(false);
      });
    return () => {
      hidup = false;
    };
  }, []);

  useEffect(() => {
    let hidup = true;
    setLoadingTemplates(true);
    daftarTemplate()
      .then((list) => {
        if (hidup) setTemplates(list);
      })
      .catch((err) => {
        if (hidup) setTemplatesError(pesanGalat(err));
      })
      .finally(() => {
        if (hidup) setLoadingTemplates(false);
      });
    return () => {
      hidup = false;
    };
  }, []);

  const idTerpilih = preset?.id;

  const templateUntukPresetAktif = useMemo(
    () => (idTerpilih ? templates.some((item) => item.preset === idTerpilih) : false),
    [idTerpilih, templates],
  );

  const muatButir = useCallback(
    async (dokumenId: string) => {
      const cache = cacheButir.current.get(dokumenId);
      if (cache) {
        setButir(cache);
        return cache;
      }
      setLoadingButir(true);
      setButirError(null);
      try {
        const list = await ketentuanDokumen(dokumenId, false);
        cacheButir.current.set(dokumenId, list);
        setButir(list);
        return list;
      } catch (err) {
        setButir([]);
        setButirError(pesanGalat(err));
        return [];
      } finally {
        setLoadingButir(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!idTerpilih) {
      setButir([]);
      setButirError(null);
      return;
    }
    if (loadingTemplates) return;
    if (templateUntukPresetAktif) {
      setButir([]);
      setLoadingButir(false);
      return;
    }
    void muatButir(idTerpilih);
  }, [idTerpilih, loadingTemplates, muatButir, templateUntukPresetAktif]);

  /** Pilih otomatis bila preset hanya punya satu varian. */
  useEffect(() => {
    if (!preset) return;
    if (templateKode && variants.some((item) => item.kode === templateKode)) return;
    if (variants.length === 1) {
      setTemplateKode(variants[0].kode);
    }
  }, [preset, variants, templateKode]);

  useEffect(() => {
    if (!templateKode) {
      setTemplateDetail(null);
      setDetailError(null);
      setLoadingDetail(false);
      return;
    }
    let hidup = true;
    const cache = cacheDetail.current.get(templateKode);
    if (cache && detailVersi === 0) {
      setTemplateDetail(cache);
      setLoadingDetail(false);
      setDetailError(null);
      return () => {
        hidup = false;
      };
    }
    setLoadingDetail(true);
    setDetailError(null);
    setTemplateDetail(null);
    detailTemplate(templateKode)
      .then((detail) => {
        cacheDetail.current.set(templateKode, detail);
        if (hidup) setTemplateDetail(detail);
      })
      .catch((err) => {
        if (hidup) {
          setTemplateDetail(null);
          setDetailError(pesanGalat(err));
        }
      })
      .finally(() => {
        if (hidup) setLoadingDetail(false);
      });
    return () => {
      hidup = false;
    };
  }, [templateKode, detailVersi]);

  const bersihkanDraf = useCallback(() => {
    generasi.current += 1;
    setDraf(null);
    setModelDokumen(null);
    setDrafError(null);
    setLoadingDraf(false);
    setFakta({});
    setFaktaTerakhir(null);
    setDrafTeks('');
    setJudul('');
    setHeaderAktif(false);
    setRingkasan(null);
    setRingkasanTampil(false);
    setRingkasanAwal(null);
    setRingkasanDasar('');
  }, []);

  const pilih = useCallback(
    (next: DokumenPreset) => {
      bersihkanDraf();
      setPreset(next);
      setTemplateKode(null);
      setTemplateDetail(null);
      setDetailError(null);
    },
    [bersihkanDraf],
  );

  const kembali = useCallback(() => {
    bersihkanDraf();
    setPreset(null);
    setTemplateKode(null);
    setTemplateDetail(null);
    setDetailError(null);
  }, [bersihkanDraf]);

  const reset = useCallback(() => {
    bersihkanDraf();
    setPreset(null);
    setButir([]);
    setTemplateKode(null);
    setTemplateDetail(null);
    setDetailError(null);
    setSesiKerja(`${Date.now()}-${Math.random().toString(16).slice(2)}`);
  }, [bersihkanDraf]);

  /** Sesi kerja baru (dipakai saat membuka entri riwayat). */
  const sesiBaru = useCallback(() => {
    setSesiKerja(`${Date.now()}-${Math.random().toString(16).slice(2)}`);
  }, []);

  const pilihTemplate = useCallback(
    (kode: string) => {
      bersihkanDraf();
      if (kode === templateKode) {
        setDetailVersi((nilai) => nilai + 1);
      } else {
        setTemplateKode(kode);
        setDetailVersi(0);
      }
    },
    [bersihkanDraf, templateKode],
  );

  const ulangDetail = useCallback(() => {
    setDetailVersi((nilai) => nilai + 1);
  }, []);

  const ubahFakta = useCallback((nama: string, nilai: unknown) => {
    setFakta((lama) => ({ ...lama, [nama]: nilai }));
    setFieldErrors((lama) => {
      if (!lama[nama]) return lama;
      const berikut = { ...lama };
      delete berikut[nama];
      return berikut;
    });
  }, []);

  const ubahJudul = useCallback((nilai: string) => {
    setJudul(nilai);
  }, []);

  const ubahHeaderAktif = useCallback((nilai: boolean) => {
    setHeaderAktif(nilai);
  }, []);

  const ubahDrafTeks = useCallback((nilai: string) => {
    setDrafTeks(nilai);
  }, []);

  const muatDrafTeks = useCallback((nilai: string | undefined) => {
    setDrafTeks(nilai ?? '');
  }, []);

  const muatJudul = useCallback((nilai: string | undefined) => {
    setJudul(nilai ?? '');
  }, []);

  const muatHeader = useCallback((nilai: boolean | undefined) => {
    setHeaderAktif(Boolean(nilai));
  }, []);

  /** Dipakai saat membuka entri riwayat: kembalikan isian yang tersimpan. */
  const muatFakta = useCallback((nilai: Record<string, unknown> | undefined) => {
    setFakta(nilai ? { ...nilai } : {});
  }, []);

  const susun = useCallback(
    async (sesi: string): Promise<DokumenResponse | null> => {
      if (!templateKode || !templateDetail) return null;
      const kode = templateKode;
      const detail = templateDetail;
      const isi = faktaTerpilih(detail, fakta);
      const nomor = ++generasi.current;

      setLoadingDraf(true);
      setDrafError(null);
      setFieldErrors({});
      try {
        const hasil = await susunDokumen({
          sesi,
          dokumen: kode,
          topik: [],
          fakta: isi,
        });
        if (generasi.current !== nomor) return null;
        const model = buatModel(hasil, kode);
        setDraf(hasil);
        setModelDokumen(model);
        setDrafTeks(serialisasiMarkdown(model));
        setJudul(hasil.judul ?? '');
        setFaktaTerakhir(isi);
        const dataPerusahaan: Record<string, string> = {};
        for (const kunci of [
          'nama_perusahaan',
          'alamat_perusahaan',
          'kontak_perusahaan',
          'nama_penandatangan',
          'jabatan_penandatangan',
        ]) {
          const nilai = isi[kunci];
          if (typeof nilai === 'string' && nilai.trim()) dataPerusahaan[kunci] = nilai;
        }
        if (Object.keys(dataPerusahaan).length > 0) setPerusahaan(dataPerusahaan);
        return hasil;
      } catch (err) {
        if (generasi.current === nomor) {
          setDrafError(pesanGalat(err));
          const detail = (err as { detail?: unknown } | null)?.detail;
          if (Array.isArray(detail)) {
            const peta: Record<string, string> = {};
            for (const item of detail) {
              if (!item || typeof item !== 'object') continue;
              const loc = (item as { loc?: unknown }).loc;
              const msg = (item as { msg?: unknown }).msg;
              if (!Array.isArray(loc) || typeof msg !== 'string') continue;
              const field = [...loc].reverse().find((bagian) => typeof bagian === 'string');
              if (typeof field === 'string') peta[field] = msg;
            }
            setFieldErrors(peta);
          }
        }
        return null;
      } finally {
        if (generasi.current === nomor) {
          setLoadingDraf(false);
        }
      }
    },
    [fakta, templateDetail, templateKode],
  );

  const muatDraf = useCallback(
    (hasil: DokumenResponse, modelTersimpan?: ModelDokumen | null) => {
      const model = modelTersimpan ?? buatModel(hasil, hasil.dokumen);
      setDraf(hasil);
      setModelDokumen(model);
      setDrafTeks(serialisasiMarkdown(model));
      setDrafError(null);
      setFaktaTerakhir(null);
      if (!templateKode) {
        const cocok = templates.find((item) => item.kode === hasil.dokumen);
        if (cocok) setTemplateKode(cocok.kode);
      }
    },
    [templates, templateKode],
  );

  const gunakanPerusahaan = useCallback(() => {
    if (perusahaan) setFakta((lama) => ({ ...lama, ...perusahaan }));
  }, [perusahaan]);

  const hapusPerusahaan = useCallback(() => setPerusahaan(null), []);

  const ubahModelDokumen = useCallback((model: ModelDokumen) => {
    setModelDokumen(model);
    setDrafTeks(serialisasiMarkdown(model));
  }, []);

  const muatFaktaTerakhir = useCallback(
    (nilai: Record<string, unknown> | undefined) => {
      setFaktaTerakhir(nilai ? { ...nilai } : null);
    },
    [],
  );

  const muatModelDokumen = useCallback((model: ModelDokumen | undefined) => {
    if (model) setModelDokumen(model);
  }, []);

  const tampilkanRingkasan = useCallback((teks: string, dasar = '') => {
    setRingkasan(teks);
    setRingkasanAwal(teks);
    setRingkasanDasar(dasar);
    setRingkasanTampil(true);
  }, []);

  /** Dipakai saat membuka entri riwayat. */
  const muatRingkasan = useCallback((teks: string, dasar = '') => {
    setRingkasan(teks);
    setRingkasanAwal(teks);
    setRingkasanDasar(dasar);
    setRingkasanTampil(true);
  }, []);

  const ubahRingkasan = useCallback((teks: string) => {
    setRingkasan(teks);
  }, []);

  const bukaRingkasan = useCallback(() => setRingkasanTampil(true), []);
  const sembunyikanRingkasan = useCallback(() => setRingkasanTampil(false), []);

  return {
    presets,
    loadingPresets,
    presetsError,
    templates,
    loadingTemplates,
    templatesError,
    preset,
    variants,
    templateAktif,
    butir,
    loadingButir,
    butirError,
    templateKode,
    templateDetail,
    muatButir,
    loadingDetail,
    detailError,
    pilihTemplate,
    ulangDetail,
    fakta,
    faktaTerakhir,
    perusahaan,
    gunakanPerusahaan,
    hapusPerusahaan,
    faktaBerubah,
    tanpaSnapshot,
    draf,
    modelDokumen,
    ubahModelDokumen,
    muatModelDokumen,
    loadingDraf,
    drafError,
    fieldErrors,
    ringkasan,
    judul,
    headerAktif,
    ubahHeaderAktif,
    muatHeader,
    sesiKerja,
    sesiBaru,
    pilih,
    kembali,
    reset,
    ubahFakta,
    ubahJudul,
    muatJudul,
    drafTeks,
    ubahDrafTeks,
    muatDrafTeks,
    muatFakta,
    muatFaktaTerakhir,
    susun,
    muatDraf,
    ringkasanTampil,
    ringkasanAwal,
    ringkasanDasar,
    tampilkanRingkasan,
    muatRingkasan,
    ubahRingkasan,
    bukaRingkasan,
    sembunyikanRingkasan,
  };
}

export type DokumenApi = ReturnType<typeof useDokumen>;
