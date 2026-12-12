import { useEffect, useMemo, useRef, useState } from 'react';

import { kunciButir, useChecklist } from '../../hooks/useChecklist';
import { cx } from '../../lib/cx';
import { contohUntuk } from '../../lib/contohDokumen';
import { namaBerkasEkspor, templateUntukPreset } from '../../lib/dokumen';
import { kunciFakta } from '../../lib/dokumenForm';
import { serialisasiMarkdown, type ModelDokumen } from '../../lib/komposisiDokumen';
import { susunRingkasan } from '../../lib/ringkasan';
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
import DokumenPaperPreview from './DokumenPaperPreview';
import DokumenReferensiDrawer from './DokumenReferensiDrawer';
import DokumenSectionEditor from './DokumenSectionEditor';

type Stage = 'choose' | 'data' | 'review' | 'edit';

type Props = {
  preset: DokumenPreset;
  butir: ButirKetentuan[];
  loadingButir: boolean;
  butirError?: string | null;
  onMuatButir: (dokumenId: string) => Promise<ButirKetentuan[]>;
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
  tanpaSnapshot?: boolean;
  onUbahFakta: (nama: string, nilai: unknown) => void;
  draf: DokumenResponse | null;
  modelDokumen: ModelDokumen | null;
  onUbahModel: (model: ModelDokumen) => void;
  drafTeks: string;
  onUbahDrafTeks: (nilai: string) => void;
  loadingDraf: boolean;
  drafError?: string | null;
  fieldErrors?: Record<string, string>;
  onSusun: () => Promise<DokumenResponse | null>;
  judul: string;
  onUbahJudul: (nilai: string) => void;
  headerAktif: boolean;
  onUbahHeader: (nilai: boolean) => void;
  sesiChecklist: string | null;
  awalChecklist?: readonly string[] | null;
  onSimpan: (pasal: string[]) => void;
  onKembali: () => void;
  onGunakanPerusahaan?: () => void;
  onHapusPerusahaan?: () => void;
  adaPerusahaan?: boolean;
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

function punyaIsi(fakta: Record<string, unknown>): boolean {
  return Object.values(fakta).some((nilai) => {
    if (nilai === null || nilai === undefined) return false;
    if (typeof nilai === 'string') return nilai.trim().length > 1;
    return true;
  });
}

function Stepper({ stage }: { stage: Stage }) {
  const aktif = stage === 'choose' ? 1 : stage === 'data' ? 2 : 3;
  const item = ['Pilih dokumen', 'Isi data', 'Tinjau dan ekspor'];
  return (
    <ol className="flex flex-wrap items-center gap-1.5 text-[10.5px]" aria-label="Tahap dokumen">
      {item.map((label, index) => {
        const nomor = index + 1;
        const lewat = nomor < aktif;
        const sekarang = nomor === aktif;
        return (
          <li key={label} className="flex items-center gap-1.5">
            <span
              className={cx(
                'grid h-5 w-5 place-items-center rounded-full border text-[9px] font-semibold',
                sekarang
                  ? 'border-navy bg-navy text-ink-inverse'
                  : lewat
                    ? 'border-navy-soft bg-navy-soft text-navy'
                    : 'border-line bg-surface text-ink-muted',
              )}
            >
              {lewat ? '✓' : nomor}
            </span>
            <span className={sekarang ? 'font-semibold text-ink' : 'text-ink-muted'}>
              {label}
            </span>
            {index < item.length - 1 && <span className="text-line-strong">›</span>}
          </li>
        );
      })}
    </ol>
  );
}

export default function DokumenEditor({
  preset,
  butir,
  loadingButir,
  butirError,
  onMuatButir,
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
  tanpaSnapshot = false,
  onUbahFakta,
  draf,
  modelDokumen,
  onUbahModel,
  drafTeks,
  onUbahDrafTeks,
  loadingDraf,
  drafError,
  fieldErrors,
  onSusun,
  judul,
  onUbahJudul,
  headerAktif,
  onUbahHeader,
  sesiChecklist,
  awalChecklist,
  onSimpan,
  onKembali,
  onGunakanPerusahaan,
  onHapusPerusahaan,
  adaPerusahaan,
  entriTersimpan,
}: Props) {
  const variants = templateUntukPreset(preset, templates);
  const templateAktif =
    variants.find((item) => item.kode === templateKode) ??
    (variants.length === 1 ? variants[0] : null);
  const adaTemplate = variants.length > 0 || Boolean(templateKode);
  const [stage, setStage] = useState<Stage>('data');
  const [refOpen, setRefOpen] = useState(false);
  const [errorDraf, setErrorDraf] = useState(false);
  const [errorJudul, setErrorJudul] = useState(false);
  const [goyang, setGoyang] = useState(0);
  const inputJudul = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<'idle' | 'tersalin' | 'gagal'>('idle');
  const [menuUnduh, setMenuUnduh] = useState(false);
  const [eksporLoading, setEksporLoading] = useState<'docx' | 'pdf' | null>(null);
  const [eksporError, setEksporError] = useState<string | null>(null);

  const nama = String(fakta.nama_perusahaan ?? '').trim();
  const judulEfektif = adaTemplate
    ? modelDokumen?.judul || draf?.judul || templateDetail?.judul || templateAktif?.judul || preset.nama
    : judul.trim() || preset.nama;

  const checklist = useChecklist(sesiChecklist, awalChecklist);
  const terpilih = useMemo(
    () => butir.filter((item) => checklist.ditandai.has(kunciButir(item))),
    [butir, checklist.ditandai],
  );

  useEffect(() => {
    if (!adaTemplate) return;
    if (!templateKode) {
      setStage('choose');
      return;
    }
    setStage(draf ? 'review' : 'data');
  }, [adaTemplate, draf, templateKode]);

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
          (modelDokumen ? serialisasiMarkdown(modelDokumen) : drafTeks) !==
            entriTersimpan.drafTeks ||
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
    if (adaTemplate) return Boolean(modelDokumen) || punyaIsi(fakta);
    return drafTeks.trim().length > 0 || checklist.ditandai.size > 0 || judul.trim().length > 0;
  }, [
    adaTemplate,
    checklist.ditandai,
    drafTeks,
    entriTersimpan,
    fakta,
    headerAktif,
    judul,
    modelDokumen,
    templateKode,
  ]);

  const teksDokumen = () => {
    if (adaTemplate) {
      return modelDokumen ? serialisasiMarkdown(modelDokumen) : drafTeks.trim();
    }
    const badan = drafTeks.trim();
    if (!headerAktif) return badan;
    if (badan.startsWith('#')) return badan;
    const kepala = `# ${judulEfektif}\nJenis dokumen: ${preset.nama}`;
    return badan ? `${kepala}\n\n${badan}` : kepala;
  };

  const konfirmasiTinggalkan = (pesan: string): boolean => {
    if (!adaPerubahan) return true;
    return window.confirm(pesan);
  };

  const kembali = () => {
    if (!konfirmasiTinggalkan('Data yang belum disimpan akan hilang. Lanjutkan?')) return;
    if (stage === 'data' && variants.length > 1) {
      setStage('choose');
      return;
    }
    onKembali();
  };

  const susun = async () => {
    if (loadingDraf) return;
    if (
      modelDokumen &&
      !window.confirm('Susun ulang akan mengganti draf dan editan bagian. Lanjutkan?')
    ) {
      return;
    }
    setErrorDraf(false);
    const hasil = await onSusun();
    if (hasil) setStage('review');
  };

  const gantiVariant = (kode: string) => {
    if (kode === templateKode) return;
    if (!konfirmasiTinggalkan('Ganti varian akan mengosongkan data saat ini. Lanjutkan?')) {
      return;
    }
    onPilihTemplate(kode);
    setStage('data');
  };

  const isiContoh = () => {
    if (!templateKode) return;
    if (punyaIsi(fakta) && !window.confirm('Ganti isian dengan contoh data sintetis?')) return;
    const contoh = contohUntuk(templateKode);
    for (const [namaField, nilai] of Object.entries(contoh)) {
      onUbahFakta(namaField, nilai);
    }
  };

  const simpan = () => {
    if (adaTemplate) {
      if (!modelDokumen && !drafTeks.trim()) {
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

  const sisipkan = () => {
    if (terpilih.length === 0) return;
    if (adaTemplate) return;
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
    if (!teksDokumen().trim()) return;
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
    if (!teksDokumen().trim()) return;
    setMenuUnduh(false);
    setEksporLoading(format);
    setEksporError(null);
    try {
      const mod = await import('../../lib/exportDokumen');
      const blob =
        adaTemplate && modelDokumen
          ? format === 'docx'
            ? await mod.buatDocxModel(modelDokumen)
            : await mod.buatPdfModel(modelDokumen)
          : format === 'docx'
            ? await mod.buatDocx(teksDokumen(), judulEfektif)
            : await mod.buatPdf(teksDokumen(), judulEfektif);
      mod.unduhBlob(blob, namaBerkasEkspor(judulEfektif, nama, format));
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

  const bukaReferensi = () => {
    setRefOpen(true);
    if (butir.length === 0) void onMuatButir(preset.id);
  };

  const kelasInput = (salah: boolean) =>
    cx(
      'h-8 w-full min-w-0 rounded-lg border px-2.5 text-[12px] text-ink outline-none transition focus:border-navy-light',
      salah ? 'placeholder:text-danger/70' : 'border-line-strong bg-surface',
      goyang > 0 && salah && 'goyang',
    );

  const rail = (
    <aside className="space-y-2">
      <div className="rounded-xl border border-line bg-surface p-3">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
          Ringkasan
        </p>
        <p className="mt-1 text-[12px] font-medium text-ink">
          {modelDokumen?.judul ?? templateDetail?.judul ?? templateAktif?.judul ?? preset.nama}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-ink-muted">
          <span>{adaTemplate ? 'Draf otomatis' : 'Dokumen manual'}</span>
          {modelDokumen && <span>·</span>}
          {modelDokumen && <span>Draf, belum direview ahli</span>}
        </div>
        {faktaBerubah && (
          <p className="mt-2 rounded-lg bg-gold-soft px-2 py-1.5 text-[10px] leading-4 text-gold-text">
            Data berubah setelah generate terakhir. Susun ulang untuk memperbarui nilai
            dan dokumen.
          </p>
        )}
        {tanpaSnapshot && (
          <p className="mt-2 rounded-lg border border-line bg-surface-muted px-2 py-1.5 text-[10px] leading-4 text-ink-muted">
            Riwayat lama tidak menyimpan data generate terakhir. Perubahan form tidak dapat
            dibandingkan secara otomatis.
          </p>
        )}
        <button
          type="button"
          onClick={bukaReferensi}
          className="mt-2 w-full rounded-lg border border-line-strong bg-surface px-2 py-1.5 text-[11px] font-medium text-ink hover:border-navy-soft hover:bg-navy-soft"
        >
          Rujukan hukum ({modelDokumen?.referensi.length ?? draf?.referensi?.length ?? 0})
        </button>
      </div>

      {modelDokumen && templateDetail && (
        <DokumenHasilInfo
          catatanVerifikasi={modelDokumen.bagian.filter((item) => item.layout === 'verification').map((item) => ({ id: item.id, teks: item.teks }))}
          draf={draf ?? {
          mode: 'dokumen',
          dokumen: modelDokumen.kode,
          judul: modelDokumen.judul,
          wajib: [],
          opsional: [],
          template: '',
          pasal: modelDokumen.referensi.map((item) => item.pasal ?? '').filter(Boolean),
          nilai: modelDokumen.nilai,
          referensi: modelDokumen.referensi,
          peringatan: modelDokumen.peringatan,
        }} fields={templateDetail.fields} />
      )}
    </aside>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="scroll-slim mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col gap-3 overflow-y-auto px-3 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-0">
            <h1 className="truncate text-[16px] font-semibold text-ink">{judulEfektif}</h1>
            {adaTemplate && <Stepper stage={stage} />}
          </div>
          <button
            type="button"
            onClick={kembali}
            className="ml-auto rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-medium text-ink-muted hover:border-navy-soft hover:text-ink"
          >
            ← Kembali
          </button>
        </div>

        {!adaTemplate ? (
          <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_360px]">
            <section className="flex min-h-0 flex-col rounded-xl border border-line bg-surface shadow-card">
              <header className="flex flex-wrap items-center gap-1.5 border-b border-line bg-surface-muted px-3 py-2">
                <h2 className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                  Dokumen
                </h2>
                <div className="ml-auto flex flex-wrap gap-1.5">
                  <button type="button" onClick={sisipkan} disabled={terpilih.length === 0 || loadingDraf} className="rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-ink disabled:opacity-50">
                    Buat ringkasan ({terpilih.length})
                  </button>
                  <button type="button" onClick={simpan} className="rounded-lg bg-navy px-2.5 py-1 text-[11px] font-medium text-ink-inverse">Simpan</button>
                  <button type="button" onClick={salin} className="rounded-lg border border-line-strong px-2.5 py-1 text-[11px]">{status === 'tersalin' ? 'Tersalin' : 'Salin'}</button>
                  <button type="button" onClick={() => setMenuUnduh((x) => !x)} className="rounded-lg border border-line-strong px-2.5 py-1 text-[11px]"><IconDownload className="mr-1 inline h-3 w-3" />Unduh</button>
                  {menuUnduh && (
                    <div className="absolute right-3 z-20 mt-8 w-44 rounded-lg border border-line-strong bg-surface py-1 shadow-pop">
                      <button type="button" onClick={() => void ekspor('pdf')} className="block w-full px-3 py-1.5 text-left text-[11.5px] hover:bg-navy-soft">PDF (.pdf)</button>
                      <button type="button" onClick={() => void ekspor('docx')} className="block w-full px-3 py-1.5 text-left text-[11.5px] hover:bg-navy-soft">Word (.docx)</button>
                      <button type="button" onClick={unduhMarkdown} className="block w-full px-3 py-1.5 text-left text-[11.5px] hover:bg-navy-soft">Markdown (.md)</button>
                    </div>
                  )}
                </div>
              </header>
              <div className="space-y-1.5 border-b border-line px-3 py-2">
                <label className="flex flex-col gap-0.5">
                  <span className="text-[10px] text-ink-muted">Judul dokumen *</span>
                  <input ref={inputJudul} value={judul} onChange={(e) => { onUbahJudul(e.target.value); if (e.target.value.trim()) setErrorJudul(false); }} placeholder="Judul dokumen" className={kelasInput(errorJudul)} />
                </label>
                <label className="flex items-center gap-2 text-[11px] text-ink-muted">
                  <input type="checkbox" checked={headerAktif} onChange={(e) => onUbahHeader(e.target.checked)} /> Tampilkan header judul dan jenis dokumen
                </label>
              </div>
              <div className="min-h-0 flex-1 overflow-auto p-3">
                <textarea value={drafTeks} onChange={(e) => onUbahDrafTeks(e.target.value)} disabled={loadingDraf} placeholder="Tulis catatan atau ringkasan di sini…" spellCheck={false} className="min-h-[360px] w-full resize-y rounded-lg border border-line bg-surface p-3 text-[12.5px] leading-6 text-ink outline-none focus:border-navy-light disabled:opacity-60" />
              </div>
            </section>
            <DokumenKetentuanList butir={butir} loading={loadingButir} error={butirError} ditandai={checklist.ditandai} onToggle={checklist.toggle} onTandaiBanyak={checklist.tandaiBanyak} onHapusSemua={checklist.hapusSemua} />
          </div>
        ) : stage === 'choose' ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {variants.map((variant) => (
              <button
                key={variant.kode}
                type="button"
                onClick={() => gantiVariant(variant.kode)}
                className={cx(
                  'rounded-xl border bg-surface p-4 text-left shadow-card transition hover:border-navy-soft hover:bg-navy-soft/40',
                  templateKode === variant.kode ? 'border-navy' : 'border-line',
                )}
              >
                <span className="block text-[13px] font-semibold text-ink">{variant.judul}</span>
                <span className="mt-1 block text-[11px] leading-5 text-ink-muted">
                  {variant.kode.includes('permohonan')
                    ? 'Diajukan oleh pekerja untuk meminta cuti.'
                    : variant.kode.includes('persetujuan')
                      ? 'Diterbitkan perusahaan untuk menyetujui cuti.'
                      : variant.kode.includes('penetapan_upah')
                      ? 'Menetapkan komponen upah bulanan pekerja.'
                      : variant.kode.includes('penyesuaian_upah')
                        ? 'Memberitahukan perubahan komponen upah pekerja.'
                        : variant.kode.includes('pemberitahuan')
                          ? 'Pemberitahuan rencana PHK kepada pekerja.'
                          : variant.kode.includes('keputusan_phk')
                            ? 'Keputusan PHK beserta hak dan prosesnya.'
                            : 'Pilih varian dokumen ini.'}
                </span>
                <span className="mt-2 inline-block text-[10.5px] font-medium text-navy">
                  Pilih varian →
                </span>
              </button>
            ))}
          </div>
        ) : stage === 'edit' && modelDokumen ? (
          <DokumenSectionEditor
            model={modelDokumen}
            onBatal={() => setStage('review')}
            onSimpan={(model) => {
              onUbahModel(model);
              setStage('review');
            }}
          />
        ) : stage === 'data' ? (
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section className="min-w-0 rounded-xl border border-line bg-surface p-3 shadow-card">
              {loadingTemplates && templates.length === 0 ? (
                <p className="text-[12px] text-ink-muted">Memuat template…</p>
              ) : templatesError && templates.length === 0 ? (
                <p className="text-[12px] text-danger">{templatesError}</p>
              ) : loadingDetail ? (
                <p className="text-[12px] text-ink-muted">Memuat form dokumen…</p>
              ) : detailError ? (
                <div className="flex flex-wrap items-center gap-2 text-[12px] text-danger">
                  {detailError}
                  <button type="button" onClick={onUlangDetail} className="rounded-lg border border-danger/40 px-2 py-1 text-[11px]">Coba lagi</button>
                </div>
              ) : templateDetail ? (
                <DokumenFaktaForm
                  fields={templateDetail.fields}
                  fakta={fakta}
                  onUbah={onUbahFakta}
                  onSusun={() => void susun()}
                  onIsiContoh={isiContoh}
                  onGunakanPerusahaan={onGunakanPerusahaan}
                  onHapusPerusahaan={onHapusPerusahaan}
                  adaPerusahaan={adaPerusahaan}
                  loading={loadingDraf}
                  error={drafError}
                  fieldErrors={fieldErrors}
                  adaDraf={Boolean(modelDokumen)}
                />
              ) : null}
            </section>
            {rail}
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                <button type="button" onClick={() => setStage('data')} className="rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-ink">Ubah data</button>
                <button type="button" onClick={() => setStage('edit')} className="rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-ink">Edit bagian</button>
                <button type="button" onClick={simpan} className="rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-ink">Simpan</button>
                <button type="button" onClick={salin} className="rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-ink"><IconCopy className="mr-1 inline h-3 w-3" />{status === 'tersalin' ? 'Tersalin' : 'Salin'}</button>
                <div className="relative">
                  <button type="button" onClick={() => setMenuUnduh((x) => !x)} disabled={Boolean(eksporLoading)} className="rounded-lg bg-navy px-2.5 py-1 text-[11px] font-medium text-ink-inverse disabled:opacity-60"><IconDownload className="mr-1 inline h-3 w-3" />{eksporLoading ? 'Menyiapkan…' : 'Unduh'}</button>
                  {menuUnduh && (
                    <div className="absolute right-0 z-20 mt-1 w-44 rounded-lg border border-line-strong bg-surface py-1 shadow-pop">
                      <button type="button" onClick={() => void ekspor('pdf')} className="block w-full px-3 py-1.5 text-left text-[11.5px] hover:bg-navy-soft">PDF (.pdf)</button>
                      <button type="button" onClick={() => void ekspor('docx')} className="block w-full px-3 py-1.5 text-left text-[11.5px] hover:bg-navy-soft">Word (.docx)</button>
                      <button type="button" onClick={unduhMarkdown} className="block w-full px-3 py-1.5 text-left text-[11.5px] hover:bg-navy-soft">Markdown (.md)</button>
                    </div>
                  )}
                </div>
              </div>
              {eksporError && <p className="mb-2 text-[11px] text-danger">{eksporError}</p>}
              {errorDraf && <p className="mb-2 text-[11px] text-danger">Susun draf terlebih dahulu sebelum menyimpan.</p>}
              {modelDokumen && modelDokumen.peringatan.length > 0 && (
                <div className="mb-2 rounded-lg border border-gold/50 bg-gold-soft px-3 py-2 text-[10.5px] leading-4 text-gold-text lg:hidden">
                  <span className="font-semibold">Perlu dicek sebelum diunduh. </span>
                  {modelDokumen.peringatan[0]}
                  {modelDokumen.peringatan.length > 1
                    ? ` (+${modelDokumen.peringatan.length - 1} catatan lain di panel ringkasan)`
                    : ''}
                </div>
              )}
              {modelDokumen ? (
                <DokumenPaperPreview model={modelDokumen} />
              ) : (
                <p className="text-[12px] text-ink-muted">Belum ada draf.</p>
              )}
            </section>
            {rail}
          </div>
        )}

        <p className="text-[10px] leading-4 text-ink-muted">
          Menyimpan ke Riwayat menyimpan data dokumen di localStorage browser ini. Gunakan
          data sintetis untuk demo. Word dan PDF selalu menyertakan disclaimer edukasi.
        </p>
      </div>

      <DokumenReferensiDrawer
        open={refOpen}
        onClose={() => setRefOpen(false)}
        butir={butir}
        loading={loadingButir}
        error={butirError}
        onMuat={() => void onMuatButir(preset.id)}
        referensiDokumen={modelDokumen?.referensi ?? draf?.referensi ?? []}
      />
    </div>
  );
}
