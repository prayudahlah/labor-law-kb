import { cx } from '../../lib/cx';
import { labelPilihan } from '../../lib/dokumen';
import type { DokumenFieldInfo } from '../../types/api';

type Props = {
  fields: DokumenFieldInfo[];
  fakta: Record<string, unknown>;
  onUbah: (nama: string, nilai: unknown) => void;
  onSusun: () => void;
  loading: boolean;
  error?: string | null;
  adaDraf: boolean;
};

function sama(kiri: unknown, kanan: unknown): boolean {
  if (typeof kiri === 'boolean' || typeof kanan === 'boolean') {
    return String(kiri).toLowerCase() === String(kanan).toLowerCase();
  }
  return String(kiri ?? '') === String(kanan ?? '');
}

/** Evaluator kondisi kecil untuk `wajibSaat`; bukan expression engine. */
function kondisiAktif(
  kondisi: Record<string, unknown> | null | undefined,
  fakta: Record<string, unknown>,
): boolean {
  if (!kondisi || Object.keys(kondisi).length === 0) return false;
  const field = kondisi.field;
  if (typeof field !== 'string') return false;
  const nilai = fakta[field];
  if ('equals' in kondisi) return sama(nilai, kondisi.equals);
  if (Array.isArray(kondisi.in)) return kondisi.in.some((item) => sama(nilai, item));
  return false;
}

function wajibAktif(field: DokumenFieldInfo, fakta: Record<string, unknown>): boolean {
  return field.wajib || kondisiAktif(field.wajibSaat, fakta);
}

function tampilField(field: DokumenFieldInfo, fakta: Record<string, unknown>): boolean {
  const kondisional =
    field.wajibSaat && Object.keys(field.wajibSaat).length > 0;
  return !kondisional || kondisiAktif(field.wajibSaat, fakta);
}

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

/** Form dinamis dari metadata template. */
export default function DokumenFaktaForm({
  fields,
  fakta,
  onUbah,
  onSusun,
  loading,
  error,
  adaDraf,
}: Props) {
  const terlihat = fields.filter((field) => tampilField(field, fakta));

  return (
    <div className="shrink-0 border-b border-line bg-surface-muted/60 px-3 py-2">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
            Data dokumen
          </h3>
          <p className="mt-0.5 text-[10.5px] text-ink-muted">
            Isi field yang relevan. Backend tetap memeriksa kelengkapan dan tipe.
          </p>
        </div>
        <button
          type="button"
          onClick={onSusun}
          disabled={loading}
          className="shrink-0 rounded-lg bg-navy px-3 py-1.5 text-[11.5px] font-medium text-ink-inverse transition hover:bg-navy-hover disabled:bg-line-strong disabled:text-surface"
        >
          {loading ? 'Menyusun…' : adaDraf ? 'Susun ulang' : 'Susun draf'}
        </button>
      </div>

      <div className="max-h-[310px] overflow-auto pr-1">
        <div className="grid gap-2 sm:grid-cols-2">
          {terlihat.map((field) => {
            const wajib = wajibAktif(field, fakta);
            const nilai = fakta[field.nama];
            const id = `dok-${field.nama}`;
            const kelas = 'rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-[12px] text-ink outline-none transition focus:border-navy-light';

            return (
              <label
                key={field.nama}
                htmlFor={id}
                className={cx(
                  'flex flex-col gap-1',
                  field.tipe === 'textarea' && 'sm:col-span-2',
                )}
              >
                <span className="text-[10.5px] font-medium text-ink-muted">
                  {field.label}
                  {wajib ? ' *' : ''}
                  {field.format === 'idr' ? ' (Rp)' : ''}
                </span>

                {field.tipe === 'textarea' ? (
                  <textarea
                    id={id}
                    value={teksNilai(nilai)}
                    onChange={(event) => onUbah(field.nama, event.target.value)}
                    rows={2}
                    className={cx(kelas, 'min-h-[44px] resize-y')}
                  />
                ) : field.tipe === 'select' ? (
                  <select
                    id={id}
                    value={teksNilai(nilai)}
                    onChange={(event) => onUbah(field.nama, event.target.value)}
                    className={kelas}
                  >
                    <option value="">Pilih…</option>
                    {field.pilihan.map((pilihan) => (
                      <option key={pilihan} value={pilihan}>
                        {labelPilihan(pilihan)}
                      </option>
                    ))}
                  </select>
                ) : field.tipe === 'boolean' ? (
                  <span className="flex min-h-[30px] items-center gap-2 rounded-lg border border-line-strong bg-surface px-2.5 py-1.5">
                    <input
                      id={id}
                      type="checkbox"
                      checked={nilai === true || nilai === 'true'}
                      onChange={(event) => onUbah(field.nama, event.target.checked)}
                      className="h-3.5 w-3.5 accent-navy"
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
                            ? 'number'
                            : 'text'
                    }
                    inputMode={
                      field.tipe === 'integer' || field.tipe === 'decimal'
                        ? 'decimal'
                        : undefined
                    }
                    min={batasBawah(field)}
                    max={field.maximum ?? undefined}
                    step={
                      field.tipe === 'integer'
                        ? 1
                        : field.tipe === 'decimal'
                          ? 0.01
                          : undefined
                    }
                    value={teksNilai(nilai)}
                    onChange={(event) => onUbah(field.nama, event.target.value)}
                    className={kelas}
                  />
                )}

                {field.harusSama !== undefined && field.harusSama !== null && (
                  <span className="text-[10px] text-ink-muted">
                    Harus bernilai {String(field.harusSama)}.
                  </span>
                )}
              </label>
            );
          })}
        </div>

        {terlihat.length === 0 && (
          <p className="text-[11.5px] text-ink-muted">
            Tidak ada field untuk varian ini.
          </p>
        )}
      </div>

      {error && (
        <p className="mt-2 rounded-lg border border-danger/40 bg-danger-soft px-2.5 py-1.5 text-[11px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
