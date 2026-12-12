import type { ButirKetentuan, DokumenReferensi } from '../../types/api';
import DokumenKetentuanList from './DokumenKetentuanList';

type Props = {
  open: boolean;
  onClose: () => void;
  butir: ButirKetentuan[];
  loading: boolean;
  error?: string | null;
  onMuat: () => void;
  referensiDokumen: DokumenReferensi[];
};

export default function DokumenReferensiDrawer({
  open,
  onClose,
  butir,
  loading,
  error,
  onMuat,
  referensiDokumen,
}: Props) {
  if (!open) return null;
  const diterapkan = referensiDokumen.filter((item) => item.ditemukan && item.pasal);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-navy/35" role="dialog" aria-modal="true">
      <button
        type="button"
        aria-label="Tutup rujukan"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />
      <aside className="relative flex h-full w-full max-w-xl flex-col border-l border-line bg-surface shadow-pop">
        <header className="flex shrink-0 items-center justify-between border-b border-line px-4 py-3">
          <div>
            <h2 className="text-[14px] font-semibold text-ink">Rujukan hukum</h2>
            <p className="text-[10.5px] text-ink-muted">
              Rujukan yang dipakai dokumen dan regulasi terkait.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-ink"
          >
            Tutup
          </button>
        </header>

        <div className="shrink-0 border-b border-line px-4 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
            Dipakai dokumen ({diterapkan.length})
          </p>
          {diterapkan.length === 0 ? (
            <p className="mt-1 text-[11.5px] text-ink-muted">
              Belum ada rujukan dari hasil generate.
            </p>
          ) : (
            <ul className="mt-1 space-y-0.5">
              {diterapkan.map((item) => (
                <li key={item.iri} className="text-[11.5px] text-ink">
                  {item.tautan ? (
                    <a
                      href={item.tautan}
                      target="_blank"
                      rel="noreferrer"
                      className="text-navy underline decoration-line-strong underline-offset-2"
                    >
                      {item.pasal}
                    </a>
                  ) : (
                    item.pasal
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
              Regulasi terkait
            </p>
            <button
              type="button"
              onClick={onMuat}
              className="rounded-lg border border-line-strong bg-surface px-2 py-1 text-[10.5px] font-medium text-ink"
            >
              Muat ulang
            </button>
          </div>
          <DokumenKetentuanList
            butir={butir}
            loading={loading}
            error={error}
            tanpaCeklis
            sembunyikanJenis
          />
        </div>
      </aside>
    </div>
  );
}
