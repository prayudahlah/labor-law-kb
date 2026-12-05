import { useEffect, useMemo, useState } from 'react';

import { hitungTopik } from '../../services/dokumenService';
import { cx } from '../../lib/cx';
import {
  type GrupTemplate,
  type NilaiHitung,
  type TemplateDef,
  type TemplateField,
} from '../../lib/dokumenTemplate';
import { buatPdfSurat, namaBerkasPdf } from '../../lib/unduhPdf';
import type { DokumenPreset } from '../../types/api';
import { IconCopy, IconDownload } from '../common/icons';

type Props = {
  preset: DokumenPreset;
  grup: GrupTemplate;
  def: TemplateDef;
  fakta: Record<string, string>;
  onUbahFakta: (nama: string, nilai: string) => void;
  onUbahVarian: (kode: string) => void;
  onSimpan: (data: { pasal: string[]; suratTeks: string }) => void;
  onKembali: () => void;
};

const kelasInput =
  'w-full rounded-md border border-line-strong bg-surface px-2 py-1.5 text-[12px] text-ink outline-none transition focus:border-navy-light';

function PratinjauSurat({ teks, def }: { teks: string; def: TemplateDef }) {
  const lines = teks.split('\n');
  const kop = def.kopBaris > 0 ? lines.slice(0, def.kopBaris) : [];
  let sisa = lines.slice(def.kopBaris);
  while (sisa.length > 0 && sisa[0].trim() === '') sisa = sisa.slice(1);
  const judul = sisa.slice(0, def.judulBaris);
  const badan = sisa.slice(def.judulBaris);
  const idx = badan.findIndex((baris) => baris.trim().startsWith('LAMPIRAN'));
  const isiBadan = idx >= 0 ? badan.slice(0, idx) : badan;
  const lampiran = idx >= 0 ? badan.slice(idx) : [];

  return (
    <div className="min-h-0 flex-1 overflow-auto bg-white px-6 py-5 font-serif text-[11.5px] leading-5 text-black">
      {kop.length > 0 && (
        <div className="text-center">
          <div className="text-[13px] font-bold">{kop[0]}</div>
          {kop.slice(1).map((baris, index) => (
            <div key={index}>{baris}</div>
          ))}
        </div>
      )}
      {kop.length > 0 && <hr className="my-2 border-black/70" />}
      {judul.length > 0 && (
        <div className="my-2 text-center">
          <div className="text-[12px] font-bold uppercase">{judul[0]}</div>
          {judul.slice(1).map((baris, index) => (
            <div key={index}>{baris}</div>
          ))}
        </div>
      )}
      {kop.length === 0 && judul.length > 0 && <hr className="my-2 border-black/70" />}
      <div className="whitespace-pre-wrap text-justify">{isiBadan.join('\n')}</div>
      {lampiran.length > 0 && (
        <div className="mt-5 border-t border-black/40 pt-3">
          <div className="whitespace-pre-wrap">{lampiran.join('\n')}</div>
        </div>
      )}
    </div>
  );
}

/**
 * Halaman template: field di kiri, pratinjau hidup di kanan.
 *
 * Angka hak (PHK/PKWT) dihitung lewat `/infer` (SWRL) dengan debounce; teks
 * lain diperbarui langsung saat mengetik.
 */
export default function DokumenTemplateEditor({
  grup,
  def,
  fakta,
  onUbahFakta,
  onUbahVarian,
  onSimpan,
  onKembali,
}: Props) {
  const [nilai, setNilai] = useState<NilaiHitung>({});
  const [loading, setLoading] = useState(false);
  const [hitungError, setHitungError] = useState<string | null>(null);
  const [coba, setCoba] = useState(false);
  const [status, setStatus] = useState<'idle' | 'tersalin' | 'gagal'>('idle');
  const [pdf, setPdf] = useState<{ url: string; nama: string } | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (pdf) URL.revokeObjectURL(pdf.url);
    };
  }, [pdf]);

  useEffect(() => {
    if (!def.hitungTopik || !def.inferFakta) {
      setNilai({});
      setLoading(false);
      return;
    }
    const faktaInfer = def.inferFakta(fakta);
    if (!faktaInfer) return;

    let hidup = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setHitungError(null);
      try {
        const hasil = await hitungTopik(def.hitungTopik as string, faktaInfer);
        if (!hidup) return;
        const rincian = hasil.rincian ?? {};
        setNilai(def.mapHasil ? def.mapHasil(rincian, hasil.nominal, fakta) : {});
      } catch {
        if (hidup) setHitungError('Perhitungan belum bisa dijalankan.');
      } finally {
        if (hidup) setLoading(false);
      }
    }, 650);

    return () => {
      hidup = false;
      window.clearTimeout(timer);
    };
  }, [fakta, def]);

  const hasil = useMemo(() => def.render(fakta, nilai), [def, fakta, nilai]);

  const kurang = useMemo(
    () =>
      def.fields
        .filter((field) => field.wajib && !(fakta[field.key] ?? '').trim())
        .map((field) => field.label),
    [def, fakta],
  );
  const aturan = useMemo(() => def.validasi?.(fakta) ?? [], [def, fakta]);

  const simpan = () => {
    setCoba(true);
    if (kurang.length > 0 || aturan.length > 0) return;
    onSimpan({ pasal: hasil.pasal, suratTeks: hasil.teks });
  };

  const salin = async () => {
    try {
      await navigator.clipboard.writeText(hasil.teks);
      setStatus('tersalin');
    } catch {
      setStatus('gagal');
    }
    window.setTimeout(() => setStatus('idle'), 2000);
  };

  const cetak = () => {
    try {
      const blob = buatPdfSurat(hasil.teks, def);
      const nama = namaBerkasPdf(def, fakta);
      const url = URL.createObjectURL(blob);
      setPdf({ url, nama });
      setPdfError(null);
      const tautan = document.createElement('a');
      tautan.href = url;
      tautan.download = nama;
      document.body.appendChild(tautan);
      tautan.click();
      tautan.remove();
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'Gagal membuat PDF.');
    }
  };

  const ubahVarian = (kode: string) => {
    if (kode === def.kode) return;
    onUbahVarian(kode);
    setCoba(false);
  };

  const renderField = (field: TemplateField) => {
    const nilaiField = fakta[field.key] ?? '';
    const lebar = field.tipe === 'textarea' ? 'sm:col-span-2' : 'sm:col-span-1';
    return (
      <label key={field.key} className={cx('flex flex-col gap-0.5', lebar)}>
        <span className="text-[10px] text-ink-muted">
          {field.label}
          {field.wajib && <span className="text-danger"> *</span>}
        </span>
        {field.tipe === 'select' ? (
          <select
            value={nilaiField}
            aria-label={field.label}
            onChange={(event) => onUbahFakta(field.key, event.target.value)}
            className={kelasInput}
          >
            <option value="">Pilih…</option>
            {(field.pilihan ?? []).map((pilihan) => (
              <option key={pilihan.nilai} value={pilihan.nilai}>
                {pilihan.label}
              </option>
            ))}
          </select>
        ) : field.tipe === 'textarea' ? (
          <textarea
            rows={2}
            value={nilaiField}
            placeholder={field.placeholder}
            aria-label={field.label}
            onChange={(event) => onUbahFakta(field.key, event.target.value)}
            className={cx(kelasInput, 'resize-none')}
          />
        ) : (
          <input
            type={
              field.tipe === 'number'
                ? 'number'
                : field.tipe === 'date'
                  ? 'date'
                  : 'text'
            }
            value={nilaiField}
            placeholder={field.placeholder}
            aria-label={field.label}
            onChange={(event) => onUbahFakta(field.key, event.target.value)}
            className={kelasInput}
          />
        )}
        {field.bantuan && (
          <span className="text-[10px] text-ink-muted">{field.bantuan}</span>
        )}
      </label>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mx-auto flex w-full min-h-0 max-w-6xl flex-1 flex-col gap-2 px-6 py-3">
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <h1 className="text-[15px] font-semibold text-ink">{grup.label}</h1>
          {grup.varian.length > 1 && (
            <div className="flex items-center gap-1 rounded-lg border border-line bg-surface p-0.5">
              {grup.varian.map((varian) => (
                <button
                  key={varian.kode}
                  type="button"
                  onClick={() => ubahVarian(varian.kode)}
                  className={cx(
                    'rounded-md px-2.5 py-0.5 text-[10.5px] font-medium transition',
                    varian.kode === def.kode
                      ? 'bg-navy text-ink-inverse'
                      : 'text-ink-muted hover:text-ink',
                  )}
                >
                  {varian.label}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={onKembali}
            className="ml-auto rounded-lg border border-line bg-surface px-2.5 py-1 text-[11.5px] font-medium text-ink-muted transition hover:border-navy-soft hover:text-ink"
          >
            ← Kembali
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-2 lg:flex-row">
          <section className="flex min-h-0 basis-[46%] flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-card lg:basis-[44%]">
            <header className="flex shrink-0 items-center gap-2 border-b border-line bg-surface-muted px-3 py-1.5">
              <h2 className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
                Isi data
              </h2>
              <span className="ml-auto text-[10px] text-ink-muted">
                {def.fields.length} field
              </span>
            </header>
            <div className="min-h-0 flex-1 overflow-auto px-4 py-3">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {def.fields.map(renderField)}
              </div>

              {coba && kurang.length > 0 && (
                <div className="mt-3 rounded-lg border border-danger/40 bg-danger-soft px-3 py-2 text-[11px] text-danger">
                  Lengkapi dulu: {kurang.join(', ')}.
                </div>
              )}
              {coba && aturan.length > 0 && (
                <div className="mt-2 rounded-lg border border-warning/40 bg-warning-soft px-3 py-2 text-[11px] text-ink">
                  {aturan.map((pesan) => (
                    <div key={pesan}>• {pesan}</div>
                  ))}
                </div>
              )}
              {hitungError && (
                <p className="mt-2 text-[11px] text-danger">{hitungError}</p>
              )}
            </div>
          </section>

          <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-card">
            <header className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-line bg-surface-muted px-3 py-1.5">
              <h2 className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
                Pratinjau
              </h2>
              {loading && (
                <span className="rounded-full bg-navy-soft px-2 py-0.5 text-[9.5px] font-medium text-navy">
                  menghitung…
                </span>
              )}
              <div className="ml-auto flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void salin()}
                  className="flex items-center gap-1 rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-ink transition hover:border-navy-soft hover:bg-navy-soft"
                >
                  <IconCopy className="h-3 w-3" />
                  {status === 'tersalin' ? 'Tersalin' : status === 'gagal' ? 'Gagal' : 'Salin'}
                </button>
                <button
                  type="button"
                  onClick={cetak}
                  disabled={loading}
                  className="flex items-center gap-1 rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-ink transition hover:border-navy-soft hover:bg-navy-soft disabled:opacity-50"
                >
                  <IconDownload className="h-3 w-3" />
                  Unduh PDF
                </button>
                <button
                  type="button"
                  onClick={simpan}
                  disabled={loading}
                  className="rounded-lg border border-navy bg-navy px-2.5 py-1 text-[11px] font-semibold text-ink-inverse transition hover:bg-navy-hover disabled:opacity-60"
                >
                  Simpan
                </button>
              </div>
            </header>
            {pdf && (
              <div className="shrink-0 border-b border-line bg-navy-soft/50 px-3 py-1.5 text-[10.5px] text-ink">
                PDF siap: <span className="font-medium">{pdf.nama}</span>.{' '}
                <a
                  href={pdf.url}
                  download={pdf.nama}
                  className="font-medium text-navy underline decoration-navy/40 underline-offset-2"
                >
                  Unduh
                </a>
                {' · '}
                <a
                  href={pdf.url}
                  className="font-medium text-navy underline decoration-navy/40 underline-offset-2"
                >
                  Buka PDF
                </a>
              </div>
            )}
            {pdfError && (
              <div className="shrink-0 border-b border-danger/30 bg-danger-soft px-3 py-1.5 text-[10.5px] text-danger">
                Gagal membuat PDF: {pdfError}
              </div>
            )}
            <PratinjauSurat teks={hasil.teks} def={def} />
          </section>
        </div>
      </div>
    </div>
  );
}
