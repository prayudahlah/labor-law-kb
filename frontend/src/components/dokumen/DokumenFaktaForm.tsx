import { useEffect } from 'react';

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
  disabled,
  salah,
}: {
  field: DokumenFieldInfo;
  nilai: unknown;
  onUbah: (nama: string, nilai: unknown) => void;
  disabled: boolean;
  salah?: boolean;
}) {
  const { tahun, bulan } = tahunBulanDariBulan(nilai);
  const kelas = cx(
    'rounded-lg border bg-surface px-2.5 py-1.5 text-[12px] text-ink outline-none focus:border-navy-light',
    salah ? 'border-danger bg-danger-soft' : 'border-line-strong',
  );
  return (
    <div id={`dok-${field.nama}`} className="grid grid-cols-2 gap-1.5">
      <label className="flex flex-col gap-0.5">
        <span className="text-[10px] text-ink-muted">Tahun</span>
        <input
          type="number"
          min={0}
          value={tahun}
          disabled={disabled}
          onChange={(event) =>
            onUbah(field.nama, bulanDariTahunBulan(event.target.value, bulan))
          }
          className={kelas}
          aria-invalid={salah ? true : undefined}
        />
      </label>
      <label className="flex flex-col gap-0.5">
        <span className="text-[10px] text-ink-muted">Bulan</span>
        <input
          type="number"
          min={0}
          max={11}
          value={bulan}
          disabled={disabled}
          onChange={(event) =>
            onUbah(field.nama, bulanDariTahunBulan(tahun, event.target.value))
          }
          className={kelas}
          aria-invalid={salah ? true : undefined}
        />
      </label>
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
  const grup = kelompokkanField(fields).filter((item) =>
    item.fields.some((field) => tampilField(field, fakta)),
  );
  const adaStatusKerja = fields.some((field) => field.nama === 'bentuk_hubungan_kerja');
  const statusKerja = String(fakta.bentuk_hubungan_kerja ?? '');
  const pkwtBelumDidukung = adaStatusKerja && statusKerja === 'PKWT';

  useEffect(() => {
    const pertama = Object.keys(fieldErrors)[0];
    if (!pertama) return;
    const elemen = document.getElementById(`dok-${pertama}`);
    if (!elemen) return;
    elemen.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const input = elemen.querySelector('input, textarea, select') as
      | HTMLInputElement
      | HTMLTextAreaElement
      | HTMLSelectElement
      | null;
    input?.focus({ preventScroll: true });
  }, [fieldErrors]);

  return (
    <div className="space-y-3">
      {adaStatusKerja && (
        <div className="rounded-xl border border-navy-soft bg-navy-soft/50 px-3 py-2 text-[11px] leading-5 text-navy">
          <span className="font-semibold">Cakupan surat PHK otomatis. </span>
          Saat ini hanya tersedia untuk karyawan tetap (PKWTT). Untuk karyawan
          kontrak (PKWT), hak terkait PHK tetap ada, tetapi draf otomatis belum
          tersedia.
        </div>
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
              onClick={onIsiContoh}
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
        const adaError = item.fields.some((field) => Boolean(fieldErrors[field.nama]));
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
                  const salah = fieldErrors[field.nama];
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
                          onUbah={onUbah}
                          disabled={loading}
                          salah={Boolean(salah)}
                        />
                      ) : field.tipe === 'textarea' ? (
                        <textarea
                          id={id}
                          value={teksNilai(nilai)}
                          onChange={(event) => onUbah(field.nama, event.target.value)}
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
                          onChange={(event) => onUbah(field.nama, event.target.value)}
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
                            onChange={(event) => onUbah(field.nama, event.target.checked)}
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
                            onUbah(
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

      {pkwtBelumDidukung && (
        <div role="alert" className="rounded-xl border border-gold/60 bg-gold-soft px-3 py-2 text-[11px] leading-5 text-gold-text">
          <span className="font-semibold">Belum dapat dilanjutkan. </span>
          Pilihan Karyawan kontrak (PKWT) belum didukung untuk surat PHK otomatis.
          Pilih Karyawan tetap (PKWTT) bila sesuai dengan fakta, atau tinjau hak
          PHK pekerja kontrak secara terpisah.
        </div>
      )}

      {error && (
        <p className="rounded-lg border border-danger/40 bg-danger-soft px-3 py-2 text-[11.5px] text-danger">
          {error}
        </p>
      )}

      <div className="sticky bottom-0 rounded-xl border border-line bg-surface/95 p-3 shadow-card backdrop-blur">
        <button
          type="button"
          onClick={onSusun}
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
