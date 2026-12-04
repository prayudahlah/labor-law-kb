import { cx } from '../../lib/cx';
import {
  deskripsiTampil,
  namaTampil,
  punyaTemplate,
} from '../../lib/dokumenTemplate';
import type { DokumenPreset } from '../../types/api';

export type AlurDokumen = 'rangkuman' | 'template';

type Props = {
  presets: DokumenPreset[];
  loading: boolean;
  error?: string | null;
  onPilih: (preset: DokumenPreset, alur: AlurDokumen) => void;
};

/**
 * Daftar jenis dokumen: kartu dengan tab Rangkuman/Template.
 *
 * Di desktop tab muncul saat kartu di-hover (atau fokus keyboard); di layar
 * sentuh tab selalu tampil karena hover tidak tersedia.
 */
export default function DokumenPicker({ presets, loading, error, onPilih }: Props) {
  if (loading) {
    return <p className="text-center text-[13px] text-ink-muted">Memuat daftar dokumen…</p>;
  }

  if (error) {
    return <p className="text-center text-[13px] text-danger">{error}</p>;
  }

  if (presets.length === 0) {
    return <p className="text-center text-[13px] text-ink-muted">Belum ada jenis dokumen.</p>;
  }

  return (
    <div className="grid grid-cols-2 gap-1.5">
      {presets.map((preset) => {
        const adaTemplate = punyaTemplate(preset.id);
        const nama = namaTampil(preset);
        const deskripsi = deskripsiTampil(preset);
        return (
          <div
            key={preset.id}
            className="group flex h-full flex-col rounded-xl border border-line bg-surface px-3 py-1.5 text-left shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-navy-soft hover:shadow-lg"
          >
            <div
              role="button"
              tabIndex={0}
              onClick={() => onPilih(preset, 'rangkuman')}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onPilih(preset, 'rangkuman');
                }
              }}
              className="cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-navy-soft"
            >
              <span className="flex w-full items-center gap-2">
                <span className="truncate text-[12px] font-semibold leading-4 text-ink">
                  {nama}
                </span>
              </span>
              {deskripsi && (
                <span className="line-clamp-1 block w-full text-[10px] leading-4 text-ink-muted">
                  {deskripsi}
                </span>
              )}
            </div>

            <div
              className={cx(
                'flex items-center gap-1 overflow-hidden opacity-0 transition-all duration-200',
                'max-h-0',
                'group-hover:mt-1.5 group-hover:max-h-10 group-hover:opacity-100',
                'group-focus-within:mt-1.5 group-focus-within:max-h-10 group-focus-within:opacity-100',
                'max-lg:mt-1.5 max-lg:max-h-10 max-lg:opacity-100',
              )}
            >
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onPilih(preset, 'rangkuman');
                }}
                aria-label={`Buka rangkuman ${nama}`}
                className={cx(
                  'rounded-md border px-2 py-0.5 text-[10px] font-medium transition',
                  adaTemplate
                    ? 'pointer-events-none border-line text-ink-muted group-hover:pointer-events-auto group-hover:border-navy-soft group-hover:bg-navy-soft group-hover:text-navy group-focus-within:pointer-events-auto max-lg:pointer-events-auto'
                    : 'pointer-events-auto border-navy-soft bg-navy-soft text-navy',
                )}
              >
                Rangkuman
              </button>
              {adaTemplate && (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onPilih(preset, 'template');
                  }}
                  aria-label={`Buka template ${nama}`}
                  className="pointer-events-none rounded-md border border-line px-2 py-0.5 text-[10px] font-medium text-ink-muted transition group-hover:pointer-events-auto group-hover:border-navy-soft group-hover:bg-navy-soft group-hover:text-navy group-focus-within:pointer-events-auto max-lg:pointer-events-auto"
                >
                  Template
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
