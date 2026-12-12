import { useMemo, useState } from 'react';

import type { BagianModel, ModelDokumen } from '../../lib/komposisiDokumen';

type Props = {
  model: ModelDokumen;
  onSimpan: (model: ModelDokumen) => void;
  onBatal: () => void;
};

const BISA_EDIT = new Set(['body', 'clause', 'opening']);

function alasanTerkunci(item: BagianModel): string {
  if (item.alasanKunci) return item.alasanKunci;
  if (item.layout === 'identity') return 'Identitas mengikuti data formulir.';
  if (item.layout === 'signature') return 'Nama dan jabatan mengikuti data formulir.';
  if (item.layout === 'compensation') return 'Nilai kompensasi dihitung dari data dan hasil inferensi.';
  if (item.layout === 'verification') return 'Catatan verifikasi berasal dari hasil pemeriksaan KB.';
  return 'Bagian ini tidak dapat diedit langsung.';
}

export default function DokumenSectionEditor({ model, onSimpan, onBatal }: Props) {
  const [bagian, setBagian] = useState<BagianModel[]>(() =>
    model.bagian.map((item) => ({ ...item })),
  );
  const [aktif, setAktif] = useState<string | null>(
    model.bagian.find((item) => BISA_EDIT.has(item.layout) && !item.terkunci)?.id ?? null,
  );

  const terpilih = useMemo(
    () => bagian.find((item) => item.id === aktif) ?? null,
    [aktif, bagian],
  );

  return (
    <div className="grid gap-3 lg:grid-cols-[220px_1fr]">
      <nav className="rounded-xl border border-line bg-surface p-2">
        <p className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
          Bagian dokumen
        </p>
        <ul className="space-y-0.5">
          {bagian.map((item) => {
            const bisa = BISA_EDIT.has(item.layout) && !item.terkunci;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-disabled={!bisa}
                  onClick={() => setAktif(item.id)}
                  className={`w-full rounded-lg px-2 py-1.5 text-left text-[11.5px] transition ${
                    aktif === item.id
                      ? 'bg-navy-soft font-medium text-navy'
                      : bisa
                        ? 'text-ink hover:bg-navy-soft'
                        : 'cursor-help text-ink-muted opacity-60'
                  }`}
                >
                  {item.judul}
                  {!bisa && <span className="ml-1 text-[9px]">terkunci</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="rounded-xl border border-line bg-surface p-3">
        {terpilih ? (
          <>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-ink">{terpilih.judul}</span>
              <textarea
                value={terpilih.teks}
                onChange={(event) =>
                  setBagian((lama) =>
                    lama.map((item) =>
                      item.id === terpilih.id
                        ? { ...item, teks: event.target.value, diedit: true }
                        : item,
                    ),
                  )
                }
                rows={12}
                disabled={terpilih.terkunci || !BISA_EDIT.has(terpilih.layout)}
                className="min-h-[280px] resize-y rounded-lg border border-line-strong bg-surface px-3 py-2 text-[12px] leading-6 text-ink outline-none focus:border-navy-light disabled:opacity-60"
              />
            </label>
            <p className="mt-1.5 text-[10.5px] text-ink-muted">
              {terpilih.terkunci || !BISA_EDIT.has(terpilih.layout)
                ? alasanTerkunci(terpilih)
                : 'Nilai hitung seperti pesangon, UPMK, total, dan saldo cuti tidak dapat diubah di sini. Ubah data sumber lalu susun ulang.'}
            </p>
          </>
        ) : (
          <p className="text-[12px] text-ink-muted">Pilih bagian yang dapat diedit.</p>
        )}

        <div className="mt-3 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onBatal}
            className="rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-[11.5px] font-medium text-ink hover:border-navy-soft"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => onSimpan({ ...model, bagian })}
            disabled={Boolean(terpilih?.terkunci || (terpilih && !BISA_EDIT.has(terpilih.layout)))}
            className="rounded-lg bg-navy px-3 py-1.5 text-[11.5px] font-medium text-ink-inverse hover:bg-navy-hover disabled:opacity-50"
          >
            Simpan perubahan
          </button>
        </div>
      </div>
    </div>
  );
}
