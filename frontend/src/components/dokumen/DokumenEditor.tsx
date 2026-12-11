import { useEffect, useMemo, useRef, useState } from 'react';

import { kunciButir, useChecklist } from '../../hooks/useChecklist';
import { cx } from '../../lib/cx';
import { namaBerkasEkspor, templateUntukPreset } from '../../lib/dokumen';
import { kunciFakta } from '../../lib/dokumenForm';
import { susunRingkasan } from '../../lib/ringkasan';
import { labelManusia } from '../../lib/text';
import type {
  ButirKetentuan,
  DokumenPreset,
  DokumenResponse,
  DokumenTemplateDetail,
  DokumenTemplateRingkas,
} from '../../types/api';
import { IconCopy, IconDownload } from '../common/icons';
import DokumenFaktaForm from './DokumenFaktaForm';
import DokumenHasilInfo from './DokumenHasilInfo';
import DokumenKetentuanList from './DokumenKetentuanList';

type Props = {
  preset: DokumenPreset;
  butir: ButirKetentuan[];
  loadingButir: boolean;
  butirError?: string | null;
  templates: DokumenTemplateRingkas[];
  loadingTemplates: boolean;
  templatesError?: string | null;
  templateKode: string | null;
  templateDetail: DokumenTemplateDetail | null;
  loadingDetail: boolean;
  detailError?: string | null;
  onPilihTemplate: (kode: string) => void;
  onUlangDetail: () => void;
  fakta: Record<string, unknown>;
  faktaBerubah: boolean;
  onUbahFakta: (nama: string, nilai: unknown) => void;
  draf: DokumenResponse | null;
  drafTeks: string;
  onUbahDrafTeks: (nilai: string) => void;
  loadingDraf: boolean;
  drafError?: string | null;
  onSusun: () => void;
  judul: string;
  onUbahJudul: (nilai: string) => void;
  /** Header (judul + jenis dokumen) aktif — hanya untuk dokumen manual. */
  headerAktif: boolean;
  onUbahHeader: (nilai: boolean) => void;
  sesiChecklist: string | null;
  awalChecklist?: readonly string[] | null;
  onSimpan: (pasal: string[]) => void;
  onKembali: () => void;
  /** Cuplikan entri tersimpan untuk menghitung status "ada perubahan". */
  entriTersimpan?: {
    fakta: Record<string, unknown>;
    drafTeks: string;
    pasal?: string[];
    judul?: string;
    header?: boolean;
    templateKode?: string;
  } | null;
};

const kunciPasal = (pasal: Iterable<string>): string => [...pasal].sort().join('\n');

/**
 * Workspace dokumen: rujukan pasal + checklist di kiri, form dan draf di kanan.
 *
 * Dokumen dengan template schema v1 memakai form dinamis dari metadata dan
 * draf penuh dari backend. Dokumen lain tetap memakai editor manual.
 */
export default function DokumenEditor({
  preset,
  butir,
  loadingButir,
  butirError,
  templates,
  loadingTemplates,
  templatesError,
  templateKode,
  templateDetail,
  loadingDetail,
  detailError,
  onPilihTemplate,
  onUlangDetail,
  fakta,
  faktaBerubah,
  onUbahFakta,
  draf,
  drafTeks,
  onUbahDrafTeks,
  loadingDraf,
  drafError,
  onSusun,
  judul,
  onUbahJudul,
  headerAktif,
  onUbahHeader,
  sesiChecklist,
  awalChecklist,
  onSimpan,
  onKembali,
  entriTersimpan,
}: Props) {
  const variants = templateUntukPreset(preset, templates);
  const templateAktif =
    variants.find((item) => item.kode === templateKode) ??
    (variants.length === 1 ? variants[0] : null);
  const adaTemplate = variants.length > 0 || Boolean(templateKode);

  const nama = String(fakta.nama_perusahaan ?? '').trim();
  const judulTemplate =
    draf?.judul || templateDetail?.judul || templateAktif?.judul || preset.nama;
  const judulEfektif = adaTemplate
    ? judulTemplate
    : judul.trim() || preset.nama;

  const checklist = useChecklist(sesiChecklist, awalChecklist);
  const terpilih = useMemo(
    () => butir.filter((item) => checklist.ditandai.has(kunciButir(item))),
    [butir, checklist.ditandai],
  );

  const [errorDraf, setErrorDraf] = useState(false);
  const [errorJudul, setErrorJudul] = useState(false);
  const [goyang, setGoyang] = useState(0);
  const inputJudul = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<'idle' | 'tersalin' | 'gagal'>('idle');
  const [menuUnduh, setMenuUnduh] = useState(false);
  const [eksporLoading, setEksporLoading] = useState<'docx' | 'pdf' | null>(null);
  const [eksporError, setEksporError] = useState<string | null>(null);

  useEffect(() => {
    if (goyang === 0) return;
    const timer = window.setTimeout(() => setGoyang(0), 400);
    return () => window.clearTimeout(timer);
  }, [goyang]);

  const adaPerubahan = useMemo(() => {
    if (entriTersimpan) {
      const pasalSama =
        kunciPasal(checklist.ditandai) === kunciPasal(entriTersimpan.pasal ?? []);
      if (adaTemplate) {
        return (
          kunciFakta(fakta) !== kunciFakta(entriTersimpan.fakta) ||
          drafTeks !== entriTersimpan.drafTeks ||
          (templateKode ?? '') !== (entriTersimpan.templateKode ?? '') ||
          !pasalSama
        );
      }
      return (
        judul.trim() !== (entriTersimpan.judul ?? '').trim() ||
        (entriTersimpan.header ?? false) !== headerAktif ||
        drafTeks !== entriTersimpan.drafTeks ||
        !pasalSama
      );
    }

    if (adaTemplate) {
      return drafTeks.trim().length > 0 || Object.keys(fakta).length > 0;
    }
    const adaIsi = drafTeks.trim().length > 0 || checklist.ditandai.size > 0;
    return adaIsi || judul.trim().length > 0;
  }, [
    checklist.ditandai,
    drafTeks,
    entriTersimpan,
    fakta,
    headerAktif,
    judul,
    adaTemplate,
    templateKode,
  ]);

  const teksDokumen = () => {
    const badan = drafTeks.trim();
    if (adaTemplate) return badan;
    if (!headerAktif) return badan;
    if (badan.startsWith('#')) return badan;
    const kepala = `# ${judulEfektif}\nJenis dokumen: ${preset.nama}`;
    return badan ? `${kepala}\n\n${badan}` : kepala;
  };

  const simpan = () => {
    if (adaTemplate) {
      if (!drafTeks.trim()) {
        setErrorDraf(true);
        return;
      }
      setErrorDraf(false);
      onSimpan([...checklist.ditandai]);
      return;
    }
    if (!judul.trim()) {
      setErrorJudul(true);
      setGoyang((nilai) => nilai + 1);
      inputJudul.current?.focus();
      return;
    }
    onSimpan([...checklist.ditandai]);
  };

  const susun = () => {
    if (
      drafTeks.trim() &&
      !window.confirm('Susun ulang akan menimpa draf yang sedang diedit. Lanjutkan?')
    ) {
      return;
    }
    setErrorDraf(false);
    onSusun();
  };

  const gantiVariant = (kode: string) => {
    if (kode === templateKode) return;
    if (
      drafTeks.trim() &&
      !window.confirm('Ganti varian akan mengosongkan draf saat ini. Lanjutkan?')
    ) {
      return;
    }
    onPilihTemplate(kode);
  };

  const sisipkan = () => {
    if (terpilih.length === 0) return;

    if (adaTemplate) {
      const baru = terpilih
        .map((item) => `- ${item.pasal} — ${labelManusia(item.jenis)}`)
        .filter((baris) => !drafTeks.includes(baris));
      if (baru.length === 0) return;
      const bagian = `[Dasar Hukum]\n${baru.join('\n')}`;
      const isi = drafTeks.replace(/\s+$/, '');
      onUbahDrafTeks(isi ? `${isi}\n${bagian}` : bagian);
      return;
    }

    const ringkas = susunRingkasan(
      judulEfektif,
      preset.nama,
      butir,
      checklist.ditandai,
      !headerAktif,
    );
    const badan = ringkas.replace(/^# .+\n+/, '');
    if (
      drafTeks.trim().length > 0 &&
      !window.confirm('Ganti isi draf dengan ringkasan pasal terpilih?')
    ) {
      return;
    }
    onUbahDrafTeks(badan);
  };

  const salin = async () => {
    if (adaTemplate && !drafTeks.trim()) return;
    try {
      await navigator.clipboard.writeText(teksDokumen());
      setStatus('tersalin');
    } catch {
      setStatus('gagal');
    }
    window.setTimeout(() => setStatus('idle'), 2000);
  };

  const unduhMarkdown = () => {
    if (!teksDokumen().trim()) return;
    const blob = new Blob([teksDokumen()], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const tautan = document.createElement('a');
    tautan.href = url;
    tautan.download = namaBerkasEkspor(judulEfektif, nama, 'md');
    document.body.appendChild(tautan);
    tautan.click();
    tautan.remove();
    URL.revokeObjectURL(url);
    setMenuUnduh(false);
  };

  const ekspor = async (format: 'docx' | 'pdf') => {
    const isi = teksDokumen().trim();
    if (!isi) return;
    setMenuUnduh(false);
    setEksporLoading(format);
    setEksporError(null);
    try {
      const { buatDocx, buatPdf, unduhBlob } = await import('../../lib/exportDokumen');
      const blob =
        format === 'docx' ? await buatDocx(isi, judulEfektif) : await buatPdf(isi, judulEfektif);
      unduhBlob(blob, namaBerkasEkspor(judulEfektif, nama, format));
    } catch (err) {
      console.warn('[dokumen] gagal membuat export.', err);
      setEksporError(
        format === 'docx'
          ? 'Gagal membuat file Word. Coba lagi.'
          : 'Gagal membuat file PDF. Coba lagi.',
      );
    } finally {
      setEksporLoading(null);
    }
  };

  const kelasInput = (salah: boolean) =>
    cx(
      'h-6 w-full min-w-0 rounded-md border px-2 text-[11px] text-ink outline-none transition focus:border-navy-light',
      salah ? 'placeholder:text-danger/70' : 'border-line-strong bg-surface',
      goyang > 0 && salah && 'goyang',
    );

  const labelAksi = adaTemplate
    ? 'Sisipkan pasal terpilih'
    : 'Buat ringkasan dari pasal terpilih';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mx-auto flex w-full min-h-0 max-w-6xl flex-1 flex-col gap-2 px-6 py-3">
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <h1 className="text-[15px] font-semibold text-ink">{preset.nama}</h1>
          {adaTemplate && variants.length > 1 && (
            <div className="flex flex-wrap items-center gap-1">
              {variants.map((variant) => {
                const aktif = variant.kode === templateKode;
                return (
                  <button
                    key={variant.kode}
                    type="button"
                    onClick={() => gantiVariant(variant.kode)}
                    aria-pressed={aktif}
                    className={cx(
                      'rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium transition',
                      aktif
                        ? 'border-navy bg-navy text-ink-inverse'
                        : 'border-line bg-surface text-ink-muted hover:border-navy-soft hover:bg-navy-soft',
                    )}
                  >
                    {variant.judul}
                  </button>
                );
              })}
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
          <div className="flex min-h-0 basis-[44%] flex-col lg:basis-[54%]">
            <DokumenKetentuanList
              butir={butir}
              loading={loadingButir}
              error={butirError}
              sembunyikanJenis
              ditandai={checklist.ditandai}
              onToggle={checklist.toggle}
              onTandaiBanyak={checklist.tandaiBanyak}
              onHapusSemua={checklist.hapusSemua}
            />
          </div>

          <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-card">
            <header className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-line bg-surface-muted px-3 py-1.5">
              <h2 className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
                Draf
              </h2>
              <div className="ml-auto flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={sisipkan}
                  disabled={terpilih.length === 0}
                  className={cx(
                    'rounded-lg border px-2.5 py-1 text-[11px] transition',
                    terpilih.length === 0
                      ? 'cursor-not-allowed border-line bg-surface text-ink-muted opacity-50'
                      : 'border-line-strong bg-surface font-medium text-ink hover:border-navy-soft hover:bg-navy-soft',
                  )}
                >
                  {labelAksi} ({terpilih.length})
                </button>
                <button
                  type="button"
                  onClick={simpan}
                  className={cx(
                    'rounded-lg border px-2.5 py-1 text-[11px] transition',
                    adaPerubahan
                      ? 'border-navy bg-navy font-semibold text-ink-inverse hover:bg-navy-hover'
                      : 'border-line bg-surface font-medium text-ink-muted hover:border-line-strong hover:text-ink',
                  )}
                >
                  Simpan
                </button>
                <button
                  type="button"
                  onClick={salin}
                  disabled={adaTemplate && !drafTeks.trim()}
                  className="flex items-center gap-1 rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-ink transition hover:border-navy-soft hover:bg-navy-soft disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <IconCopy className="h-3 w-3" />
                  {status === 'tersalin' ? 'Tersalin' : status === 'gagal' ? 'Gagal' : 'Salin'}
                </button>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setMenuUnduh((nilai) => !nilai)}
                    disabled={!teksDokumen().trim() || Boolean(eksporLoading)}
                    className="flex items-center gap-1 rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-ink transition hover:border-navy-soft hover:bg-navy-soft disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <IconDownload className="h-3 w-3" />
                    {eksporLoading ? 'Menyiapkan…' : 'Unduh'}
                  </button>
                  {menuUnduh && (
                    <div className="absolute right-0 z-20 mt-1 w-44 overflow-hidden rounded-lg border border-line-strong bg-surface py-1 shadow-pop">
                      <button
                        type="button"
                        onClick={() => void ekspor('docx')}
                        className="block w-full px-3 py-1.5 text-left text-[11.5px] text-ink hover:bg-navy-soft"
                      >
                        Word (.docx)
                      </button>
                      <button
                        type="button"
                        onClick={() => void ekspor('pdf')}
                        className="block w-full px-3 py-1.5 text-left text-[11.5px] text-ink hover:bg-navy-soft"
                      >
                        PDF (.pdf)
                      </button>
                      <button
                        type="button"
                        onClick={unduhMarkdown}
                        className="block w-full px-3 py-1.5 text-left text-[11.5px] text-ink hover:bg-navy-soft"
                      >
                        Markdown (.md)
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </header>

            {eksporError && (
              <p className="shrink-0 border-b border-line px-3 py-1.5 text-[10.5px] text-danger">
                {eksporError}
              </p>
            )}

            <p className="shrink-0 border-b border-line bg-surface px-3 py-1.5 text-[10px] leading-4 text-ink-muted">
              Menyimpan ke Riwayat menyimpan data dokumen di localStorage browser ini.
              Gunakan data sintetis untuk demo. Word dan PDF selalu menyertakan disclaimer
              edukasi.
            </p>

            {loadingTemplates && templates.length === 0 ? (
              <div className="px-3 py-2 text-[11.5px] text-ink-muted">
                Memuat daftar template…
              </div>
            ) : templatesError && templates.length === 0 && !templateKode ? (
              <div className="px-3 py-2 text-[11.5px] text-danger">
                {templatesError}
              </div>
            ) : adaTemplate ? (
              <>
                {!templateKode ? (
                  <div className="px-3 py-2 text-[11.5px] text-ink-muted">
                    Pilih varian dokumen di atas.
                  </div>
                ) : loadingDetail ? (
                  <div className="px-3 py-2 text-[11.5px] text-ink-muted">
                    Memuat form dokumen…
                  </div>
                ) : detailError ? (
                  <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-[11.5px] text-danger">
                    <span>{detailError}</span>
                    <button
                      type="button"
                      onClick={onUlangDetail}
                      className="rounded-lg border border-danger/40 bg-surface px-2 py-0.5 text-[10.5px] font-medium text-danger"
                    >
                      Coba lagi
                    </button>
                  </div>
                ) : templateDetail ? (
                  <DokumenFaktaForm
                    fields={templateDetail.fields}
                    fakta={fakta}
                    onUbah={onUbahFakta}
                    onSusun={susun}
                    loading={loadingDraf}
                    error={drafError}
                    adaDraf={Boolean(drafTeks.trim())}
                  />
                ) : null}

                {faktaBerubah && (
                  <div className="shrink-0 border-b border-line bg-gold-soft px-3 py-2 text-[10.5px] leading-4 text-gold-text">
                    Data form berubah setelah draf terakhir dibuat. Draf dan nilai di
                    bawah masih menggambarkan generate sebelumnya. Susun ulang untuk
                    memperbarui.
                  </div>
                )}

                {draf && templateDetail && (
                  <DokumenHasilInfo
                    draf={draf}
                    fields={templateDetail.fields}
                    diedit={drafTeks !== draf.template}
                  />
                )}

                {errorDraf && (
                  <p className="shrink-0 border-b border-line px-3 py-1.5 text-[10.5px] text-danger">
                    Susun draf terlebih dahulu sebelum menyimpan.
                  </p>
                )}

                <div className="flex min-h-0 flex-1 flex-col overflow-auto">
                  <textarea
                    value={drafTeks}
                    onChange={(event) => onUbahDrafTeks(event.target.value)}
                    placeholder="Isi data dokumen lalu tekan Susun draf."
                    spellCheck={false}
                    disabled={loadingDraf}
                    className="min-h-[160px] w-full flex-1 resize-none bg-transparent px-5 py-3 text-[12px] leading-7 text-ink outline-none placeholder:text-line-strong"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="shrink-0 space-y-1.5 border-b border-line px-3 py-2">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[10px] text-ink-muted">
                      Judul dokumen <span className="text-danger">*</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        ref={inputJudul}
                        value={judul}
                        onChange={(event) => {
                          onUbahJudul(event.target.value);
                          if (event.target.value.trim().length > 0) setErrorJudul(false);
                        }}
                        placeholder="Surat Pemberitahuan PHK — Budi"
                        aria-label="Judul dokumen"
                        aria-invalid={errorJudul}
                        style={
                          errorJudul
                            ? {
                                borderColor: 'var(--c-danger)',
                                backgroundColor: 'var(--c-danger-soft)',
                              }
                            : undefined
                        }
                        className={kelasInput(errorJudul)}
                      />
                      <button
                        type="button"
                        onClick={() => onUbahHeader(!headerAktif)}
                        aria-pressed={headerAktif}
                        title={
                          headerAktif
                            ? 'Sembunyikan judul dan jenis dokumen dari draf'
                            : 'Tampilkan judul dan jenis dokumen di atas draf'
                        }
                        className={cx(
                          'h-6 shrink-0 rounded-md border px-2 text-[10.5px] font-medium transition',
                          headerAktif
                            ? 'border-navy-soft bg-navy-soft text-navy hover:border-navy'
                            : 'border-line-strong bg-surface text-ink-muted hover:border-navy-soft hover:text-ink',
                        )}
                      >
                        {headerAktif ? 'Sembunyikan Header' : 'Aktifkan Header'}
                      </button>
                    </div>
                    {errorJudul && (
                      <span className="text-[10.5px] text-danger">
                        Judul dokumen wajib diisi sebelum menyimpan.
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex min-h-0 flex-1 flex-col overflow-auto">
                  {headerAktif && (
                    <>
                      <div className="shrink-0 px-5 pt-3.5 text-center">
                        <h3 className="text-[14px] font-bold leading-snug text-ink">
                          {judulEfektif}
                        </h3>
                        <p className="mt-0.5 text-[10.5px] text-ink-muted">
                          Jenis dokumen: {preset.nama}
                        </p>
                      </div>
                      <div className="mx-5 mt-2 h-px shrink-0 bg-line-strong" />
                    </>
                  )}
                  <textarea
                    value={drafTeks}
                    onChange={(event) => onUbahDrafTeks(event.target.value)}
                    placeholder="Tulis catatan atau ringkasan di sini…"
                    spellCheck={false}
                    className={cx(
                      'min-h-[120px] w-full flex-1 resize-none bg-transparent px-5 py-2.5 text-[12px] leading-7 text-ink outline-none placeholder:text-line-strong',
                      !headerAktif && 'pt-4',
                    )}
                  />
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
