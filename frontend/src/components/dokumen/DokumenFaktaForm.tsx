import { useEffect, useState } from 'react';

import { cx } from '../../lib/cx';
import {
  bulanDariTahunBulan,
  deskripsiPilihanField,
  formatRupiahInput,
  helpField,
  kelompokkanField,
  labelField,
  labelPilihanField,
  parseRupiahInput,
  placeholderField,
  tahunBulanDariBulan,
  tampilField,
  validasiNumerik,
  wajibAktif,
} from '../../lib/dokumenForm';
import type { DokumenFieldInfo } from '../../types/api';

type Props = {
  fields: DokumenFieldInfo[];
  fakta: Record<string, unknown>;
  onUbah: (nama: string, nilai: unknown) => void;
  onSusun: () => void;
  onIsiContoh?: () => void;
  onGunakanPerusahaan?: () => void;
  onHapusPerusahaan?: () => void;
  adaPerusahaan?: boolean;
  loading: boolean;
  error?: string | null;
  fieldErrors?: Record<string, string>;
  adaDraf: boolean;
};

function teksNilai(nilai: unknown): string {
  if (nilai === undefined || nilai === null) return '';
  if (typeof nilai === 'boolean') return nilai ? 'true' : 'false';
  return String(nilai);
}

function batasBawah(field: DokumenFieldInfo): number | undefined {
  if (field.minimumEksklusif !== undefined && field.minimumEksklusif !== null) {
    return field.tipe === 'integer'
      ? field.minimumEksklusif + 1
      : field.minimumEksklusif + 0.01;
  }
  return field.minimum ?? undefined;
}

function TenureInput({
  field,
  nilai,
  onUbah,
  onError,
  disabled,
  salah,
  resetKey,
}: {
  field: DokumenFieldInfo;
  nilai: unknown;
  onUbah: (nama: string, nilai: unknown) => void;
  onError: (nama: string, pesan: string | null) => void;
  disabled: boolean;
  salah?: boolean;
  resetKey: number;
}) {
  const kanonik = tahunBulanDariBulan(nilai);
  const [tahun, setTahun] = useState(kanonik.tahun);
  const [bulan, setBulan] = useState(kanonik.bulan);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTahun(kanonik.tahun);
    setBulan(kanonik.bulan);
    setError(null);
  }, [kanonik.tahun, kanonik.bulan, resetKey]);

  const kelas = cx(
    'rounded-lg border bg-surface px-2.5 py-1.5 text-[12px] text-ink outline-none focus:border-navy-light',
    salah || error ? 'border-danger bg-danger-soft' : 'border-line-strong',
  );

  const ubah = (tahunBaru: string, bulanBaru: string) => {
    setTahun(tahunBaru);
    setBulan(bulanBaru);
    const t = tahunBaru.trim();
    const b = bulanBaru.trim();
    if (!t && !b) {
      setError(null);
      onError(field.nama, null);
      onUbah(field.nama, '');
      return;
    }
    const tNum = Number(t || 0);
    const bNum = Number(b || 0);
    let pesan: string | null = null;
    if (!Number.isSafeInteger(tNum) || tNum < 0) {
      pesan = 'Tahun harus angka bulat dan tidak negatif.';
    } else if (!Number.isSafeInteger(bNum) || bNum < 0 || bNum > 11) {
      pesan = 'Bulan harus angka bulat 0 sampai 11.';
    } else if (!Number.isSafeInteger(tNum * 12 + bNum)) {
      pesan = 'Masa kerja terlalu besar.';
    }
    if (pesan) {
      setError(pesan);
      onError(field.nama, pesan);
      return;
    }
    setError(null);
    onError(field.nama, null);
    onUbah(field.nama, bulanDariTahunBulan(t, b));
  };

  return (
    <div id={`dok-${field.nama}`} className="grid grid-cols-2 gap-1.5">
      <label className="flex flex-col gap-0.5">
        <span className="text-[10px] text-ink-muted">Tahun</span>
        <input
          type="text"
          inputMode="numeric"
          value={tahun}
          disabled={disabled}
          onChange={(event) => ubah(event.target.value, bulan)}
          className={kelas}
          aria-invalid={salah || error ? true : undefined}
        />
      </label>
      <label className="flex flex-col gap-0.5">
        <span className="text-[10px] text-ink-muted">Bulan</span>
        <input
          type="text"
          inputMode="numeric"
          value={bulan}
          disabled={disabled}
          onChange={(event) => ubah(tahun, event.target.value)}
          className={kelas}
          aria-invalid={salah || error ? true : undefined}
        />
      </label>
      {error && (
        <p className="col-span-2 text-[10.5px] font-medium text-danger">{error}</p>
      )}
    </div>
  );
}

/** Form dinamis dari metadata template. */
export default function DokumenFaktaForm({
  fields,
  fakta,
  onUbah,
  onSusun,
  onIsiContoh,
  onGunakanPerusahaan,
  onHapusPerusahaan,
  adaPerusahaan = false,
  loading,
  error,
  fieldErrors = {},
  adaDraf,
}: Props) {
  const [errorLokal, setErrorLokal] = useState<Record<string, string>>({});
  const [versiContoh, setVersiContoh] = useState(0);
  useEffect(() => {
    setErrorLokal({});
    setVersiContoh((versi) => versi + 1);
  }, [fields]);
  const semuaError = { ...fieldErrors, ...errorLokal };
  const kunciError = Object.keys(semuaError).sort().join('|');
  const statusField = fields.find((field) => field.nama === 'bentuk_hubungan_kerja');
  const grup = kelompokkanField(
    fields.filter((field) => field.nama !== 'bentuk_hubungan_kerja'),
  ).filter((item) => item.fields.some((field) => tampilField(field, fakta)));
  const adaStatusKerja = Boolean(statusField);
  const statusKerja = String(fakta.bentuk_hubungan_kerja ?? '');
  const pkwtBelumDidukung = adaStatusKerja && statusKerja === 'PKWT';

  const ubah = (nama: string, nilai: unknown) => {
    setErrorLokal((lama) => {
      if (!lama[nama]) return lama;
      const berikut = { ...lama };
      delete berikut[nama];
      return berikut;
    });
    onUbah(nama, nilai);
  };

  const aturError = (nama: string, pesan: string | null) => {
    setErrorLokal((lama) => {
      if (pesan) return { ...lama, [nama]: pesan };
      if (!lama[nama]) return lama;
      const berikut = { ...lama };
      delete berikut[nama];
      return berikut;
    });
  };

  const susun = () => {
    const salah = validasiNumerik(fields, fakta);
    const lokalAktif = Object.entries(errorLokal).filter(([nama]) => {
      const field = fields.find((item) => item.nama === nama);
      return field ? tampilField(field, fakta) : false;
    });
    if (Object.keys(salah).length > 0 || lokalAktif.length > 0) {
      setErrorLokal({ ...errorLokal, ...salah });
      return;
    }
    setErrorLokal({});
    onSusun();
  };

  useEffect(() => {
    const pertama = Object.keys(semuaError)[0];
    if (!pertama) return;
    const elemen = document.getElementById(`dok-${pertama}`);
    if (!elemen) return;
    elemen.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const input = elemen.matches('input, textarea, select')
      ? (elemen as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement)
      : (elemen.querySelector('input, textarea, select') as
          | HTMLInputElement
          | HTMLTextAreaElement
          | HTMLSelectElement
          | null);
    input?.focus({ preventScroll: true });
  }, [kunciError]);

  return (
    <div className="space-y-3">
      {statusField && (
        <section className="rounded-xl border border-navy-soft bg-navy-soft/50 p-3">
          <p className="text-[11px] leading-5 text-navy">
            <span className="font-semibold">Cakupan surat PHK otomatis. </span>
            Saat ini hanya tersedia untuk karyawan tetap (PKWTT). Untuk karyawan
            kontrak (PKWT), hak terkait PHK tetap ada, tetapi draf otomatis belum
            tersedia.
          </p>
          <label htmlFor="dok-bentuk_hubungan_kerja" className="mt-2 flex flex-col gap-1">
            <span className="text-[11px] font-medium text-ink">
              {labelField(statusField)} *
            </span>
            <select
              id="dok-bentuk_hubungan_kerja"
              value={statusKerja}
              onChange={(event) => ubah('bentuk_hubungan_kerja', event.target.value)}
              disabled={loading}
              aria-invalid={Boolean(semuaError.bentuk_hubungan_kerja) || undefined}
              className={cx(
                'rounded-lg border bg-surface px-2.5 py-1.5 text-[12px] text-ink outline-none focus:border-navy-light',
                semuaError.bentuk_hubungan_kerja ? 'border-danger bg-danger-soft' : 'border-line-strong',
              )}
            >
              <option value="">Pilih status pekerja…</option>
              {statusField.pilihan.map((pilihan) => (
                <option key={pilihan} value={pilihan}>
                  {labelPilihanField(statusField, pilihan)}
                </option>
              ))}
            </select>
            {statusKerja && (
              <span className="text-[10px] leading-4 text-ink-muted">
                {deskripsiPilihanField(statusField, statusKerja)}
              </span>
            )}
            {semuaError.bentuk_hubungan_kerja && (
              <span className="text-[10.5px] font-medium text-danger">
                {semuaError.bentuk_hubungan_kerja}
              </span>
            )}
          </label>
          {pkwtBelumDidukung && (
            <p role="alert" className="mt-2 rounded-lg border border-gold/60 bg-gold-soft px-2.5 py-1.5 text-[10.5px] leading-4 text-gold-text">
              Pilihan ini belum didukung untuk surat PHK otomatis. Hak terkait PHK
              tetap ada, tetapi draf otomatis belum tersedia.
            </p>
          )}
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[13px] font-semibold text-ink">Isi data dokumen</h3>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            Bagian bertanda * wajib diisi. Data lain dapat dilengkapi kemudian.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {adaPerusahaan && onGunakanPerusahaan && (
            <button
              type="button"
              onClick={onGunakanPerusahaan}
              disabled={loading}
              className="rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-ink hover:border-navy-soft hover:bg-navy-soft disabled:opacity-50"
            >
              Gunakan data perusahaan
            </button>
          )}
          {adaPerusahaan && onHapusPerusahaan && (
            <button
              type="button"
              onClick={onHapusPerusahaan}
              disabled={loading}
              className="rounded-lg border border-line bg-surface px-2.5 py-1 text-[10.5px] font-medium text-ink-muted hover:border-danger hover:text-danger disabled:opacity-50"
            >
              Hapus data perusahaan
            </button>
          )}
          {onIsiContoh && (
            <button
              type="button"
              onClick={() => {
                setErrorLokal({});
                setVersiContoh((versi) => versi + 1);
                onIsiContoh?.();
              }}
              disabled={loading}
              className="rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-ink hover:border-navy-soft hover:bg-navy-soft disabled:opacity-50"
            >
              Isi contoh data
            </button>
          )}
        </div>
      </div>

      {grup.map((item) => {
        const adaWajib = item.fields.some((field) => wajibAktif(field, fakta));
        const adaError = item.fields.some((field) => Boolean(semuaError[field.nama]));
        return (
          <details
            key={item.id}
            open={adaWajib || adaError || item.id === 'company'}
            className="rounded-xl border border-line bg-surface"
          >
            <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2">
              <span className="text-[12px] font-semibold text-ink">{item.judul}</span>
              {adaWajib && (
                <span className="rounded-full bg-gold-soft px-1.5 py-0.5 text-[9px] font-medium text-gold-text">
                  wajib
                </span>
              )}
              {item.deskripsi && (
                <span className="hidden text-[10.5px] text-ink-muted sm:inline">
                  {item.deskripsi}
                </span>
              )}
            </summary>
            <div className="grid gap-2.5 border-t border-line px-3 py-3 sm:grid-cols-2">
              {item.fields
                .filter((field) => tampilField(field, fakta))
                .map((field) => {
                  const wajib = wajibAktif(field, fakta);
                  const nilai = fakta[field.nama];
                  const id = `dok-${field.nama}`;
                  const bantuan = helpField(field);
                  const salah = semuaError[field.nama];
                  const kelas = cx(
                    'rounded-lg border bg-surface px-2.5 py-1.5 text-[12px] text-ink outline-none transition focus:border-navy-light',
                    salah ? 'border-danger bg-danger-soft' : 'border-line-strong',
                  );

                  return (
                    <label
                      key={field.nama}
                      htmlFor={id}
                      className={cx(
                        'flex flex-col gap-1',
                        field.tipe === 'textarea' && 'sm:col-span-2',
                      )}
                    >
                      <span className="text-[11px] font-medium text-ink">
                        {labelField(field)}
                        {wajib ? ' *' : ' (opsional)'}
                        {field.format === 'idr' ? ' (Rp)' : ''}
                      </span>

                      {field.nama === 'masa_kerja_bulan' ? (
                        <TenureInput
                          field={field}
                          nilai={nilai}
                          onUbah={ubah}
                          onError={aturError}
                          disabled={loading}
                          salah={Boolean(salah)}
                          resetKey={versiContoh}
                        />
                      ) : field.tipe === 'textarea' ? (
                        <textarea
                          id={id}
                          value={teksNilai(nilai)}
                          onChange={(event) => ubah(field.nama, event.target.value)}
                          rows={3}
                          disabled={loading}
                          placeholder={placeholderField(field)}
                          aria-invalid={salah ? true : undefined}
                          className={cx(kelas, 'min-h-[64px] resize-y')}
                        />
                      ) : field.tipe === 'select' ? (
                        <select
                          id={id}
                          value={teksNilai(nilai)}
                          onChange={(event) => ubah(field.nama, event.target.value)}
                          disabled={loading}
                          aria-invalid={salah ? true : undefined}
                          className={kelas}
                        >
                          <option value="">Pilih…</option>
                          {field.pilihan.map((pilihan) => (
                            <option key={pilihan} value={pilihan}>
                              {labelPilihanField(field, pilihan)}
                            </option>
                          ))}
                        </select>
                      ) : field.tipe === 'boolean' ? (
                        <span className="flex min-h-[34px] items-center gap-2 rounded-lg border border-line-strong bg-surface px-2.5 py-1.5">
                          <input
                            id={id}
                            type="checkbox"
                            checked={nilai === true || nilai === 'true'}
                            onChange={(event) => ubah(field.nama, event.target.checked)}
                            disabled={loading}
                            className="h-4 w-4 accent-navy"
                          />
                          <span className="text-[12px] text-ink">
                            {nilai === true || nilai === 'true' ? 'Ya' : 'Tidak'}
                          </span>
                        </span>
                      ) : (
                        <input
                          id={id}
                          type={
                            field.tipe === 'date'
                              ? 'date'
                              : field.tipe === 'time'
                                ? 'time'
                                : field.tipe === 'integer' || field.tipe === 'decimal'
                                  ? 'text'
                                  : 'text'
                          }
                          inputMode={
                            field.format === 'idr' || field.tipe === 'decimal'
                              ? 'numeric'
                              : field.tipe === 'integer'
                                ? 'numeric'
                                : undefined
                          }
                          min={batasBawah(field)}
                          max={field.maximum ?? undefined}
                          placeholder={placeholderField(field)}
                          value={
                            field.format === 'idr'
                              ? formatRupiahInput(nilai)
                              : teksNilai(nilai)
                          }
                          onChange={(event) =>
                            ubah(
                              field.nama,
                              field.format === 'idr'
                                ? parseRupiahInput(event.target.value)
                                : event.target.value,
                            )
                          }
                          disabled={loading}
                          aria-invalid={salah ? true : undefined}
                          className={kelas}
                        />
                      )}

                      {field.tipe === 'select' && nilai !== undefined && nilai !== null && nilai !== '' && (
                        <span className="text-[10px] leading-4 text-ink-muted">
                          {deskripsiPilihanField(field, String(nilai))}
                        </span>
                      )}
                      {bantuan && (
                        <span className="text-[10px] leading-4 text-ink-muted">{bantuan}</span>
                      )}
                      {salah && (
                        <span className="text-[10.5px] font-medium text-danger">{salah}</span>
                      )}
                    </label>
                  );
                })}
            </div>
          </details>
        );
      })}

      {error && (
        <p className="rounded-lg border border-danger/40 bg-danger-soft px-3 py-2 text-[11.5px] text-danger">
          {error}
        </p>
      )}

      <div className="sticky bottom-0 rounded-xl border border-line bg-surface/95 p-3 shadow-card backdrop-blur">
        <button
          type="button"
          onClick={susun}
          disabled={loading || pkwtBelumDidukung}
          className="w-full rounded-lg bg-navy px-4 py-2.5 text-[13px] font-semibold text-ink-inverse transition hover:bg-navy-hover disabled:bg-line-strong disabled:text-surface"
        >
          {loading ? 'Menyusun draf…' : adaDraf ? 'Susun ulang draf' : 'Susun draf'}
        </button>
        <p className="mt-1.5 text-center text-[10px] text-ink-muted">
          Data yang dihitung sistem tidak dapat diedit langsung di dokumen.
        </p>
      </div>
    </div>
  );
}
