import { formatAngka, formatRupiah } from '../../lib/text';
import type { DokumenFieldInfo, DokumenResponse } from '../../types/api';

type Props = {
  draf: DokumenResponse;
  fields: DokumenFieldInfo[];
  diedit?: boolean;
};

const LABEL_NILAI: Record<string, string> = {
  bulan_up: 'Pesangon (bulan upah)',
  bulan_upmk: 'UPMK (bulan upah)',
  total_bulan: 'Total UP + UPMK (bulan upah)',
  nominal_total: 'Total UP + UPMK',
  nominal_up: 'Nominal pesangon',
  nominal_upmk: 'Nominal UPMK',
  masa_kerja_tahun: 'Masa kerja',
  alasan_phk_label: 'Alasan PHK',
  pasal_rujukan: 'Pasal rujukan',
  hak_cuti: 'Hak cuti menurut KB',
  durasi_hak_cuti: 'Durasi rujukan KB',
  sisa_cuti_sesudah: 'Sisa cuti setelah pengajuan',
  upah_bulanan_total: 'Upah bulanan total',
  hari: 'Hari',
};

function labelNilai(kunci: string): string {
  return LABEL_NILAI[kunci] ?? kunci.replace(/_/g, ' ');
}

function formatNilai(kunci: string, nilai: unknown): string {
  if (nilai === null || nilai === undefined) return '-';
  if (typeof nilai === 'boolean') return nilai ? 'Ya' : 'Tidak';
  if (typeof nilai === 'number') {
    if (kunci.startsWith('nominal') || kunci.includes('upah')) {
      return formatRupiah(nilai);
    }
    if (kunci.includes('bulan')) return `${formatAngka(nilai)} bulan`;
    return formatAngka(nilai);
  }
  if (Array.isArray(nilai)) return nilai.map(String).join(', ');
  return String(nilai);
}

/** Ringkasan hasil backend: status, peringatan, nilai turunan, rujukan. */
export default function DokumenHasilInfo({ draf, fields, diedit = false }: Props) {
  const namaField = new Set(fields.map((field) => field.nama));
  const nilaiTurunan = Object.entries(draf.nilai ?? {}).filter(
    ([kunci, nilai]) =>
      !namaField.has(kunci) &&
      nilai !== null &&
      nilai !== undefined &&
      String(nilai).trim() !== '',
  );
  const referensi = (draf.referensi ?? []).filter(
    (item) => item.ditemukan && item.pasal,
  );
  const peringatan = draf.peringatan ?? [];

  return (
    <div className="shrink-0 space-y-2 border-b border-line bg-surface px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full border border-navy-soft bg-navy-soft px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-navy">
          Draf
        </span>
        {draf.status && (
          <span className="text-[10.5px] text-ink-muted">
            {draf.status === 'draft_pending_expert_review'
              ? 'Draf, menunggu review ahli'
              : draf.status.replace(/_/g, ' ')}
          </span>
        )}
        <span className="text-[10.5px] text-ink-muted">
          {draf.lengkap === false ? 'Belum lengkap' : 'Data wajib terisi'}
        </span>
        {draf.catatan && (
          <span className="ml-auto text-[10.5px] text-ink-muted">{draf.catatan}</span>
        )}
      </div>

      {diedit && (
        <p className="rounded-lg border border-line bg-surface-muted px-2.5 py-1.5 text-[10.5px] text-ink-muted">
          Draf sudah diedit manual. Nilai dan rujukan di bawah berasal dari hasil
          generate terakhir, bukan dari isi draf yang sedang diedit.
        </p>
      )}

      {peringatan.length > 0 && (
        <div className="rounded-lg border border-gold/50 bg-gold-soft px-2.5 py-1.5">
          <p className="text-[10.5px] font-semibold text-gold-text">Perlu dicek</p>
          <ul className="mt-0.5 list-inside list-disc space-y-0.5 text-[10.5px] leading-4 text-gold-text">
            {peringatan.map((item, index) => (
              <li key={`${index}-${item}`}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      {nilaiTurunan.length > 0 && (
        <details className="rounded-lg border border-line bg-surface-muted px-2.5 py-1.5">
          <summary className="cursor-pointer text-[10.5px] font-semibold text-ink">
            Nilai dari backend
          </summary>
          <dl className="mt-1 grid gap-x-3 gap-y-1 sm:grid-cols-2">
            {nilaiTurunan.map(([kunci, nilai]) => (
              <div key={kunci} className="flex items-baseline justify-between gap-2">
                <dt className="text-[10.5px] text-ink-muted">{labelNilai(kunci)}</dt>
                <dd className="text-right text-[10.5px] font-medium tabular-nums text-ink">
                  {formatNilai(kunci, nilai)}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}

      {referensi.length > 0 && (
        <details className="rounded-lg border border-line bg-surface-muted px-2.5 py-1.5">
          <summary className="cursor-pointer text-[10.5px] font-semibold text-ink">
            Rujukan draf ({referensi.length})
          </summary>
          <ul className="mt-1 space-y-0.5">
            {referensi.map((item) => (
              <li key={item.iri} className="text-[10.5px] text-ink">
                {item.tautan ? (
                  <a
                    href={item.tautan}
                    target="_blank"
                    rel="noreferrer"
                    className="text-navy underline decoration-line-strong underline-offset-2 hover:text-navy-hover"
                  >
                    {item.pasal}
                  </a>
                ) : (
                  item.pasal
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
