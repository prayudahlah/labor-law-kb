import { formatAngka, formatRupiah } from '../../lib/text';
import {
  barisIdentitas,
  barisKompensasi,
  paragraf,
  referensiUnik,
  type ModelDokumen,
} from '../../lib/komposisiDokumen';

type Props = {
  model: ModelDokumen;
};

function JudulBagian({ children }: { children: string }) {
  return (
    <h3 className="mb-1.5 mt-4 text-[12px] font-bold uppercase tracking-wide text-black">
      {children}
    </h3>
  );
}

function Identitas({ teks }: { teks: string }) {
  const baris = barisIdentitas(teks);
  if (baris.every((item) => !item.label)) {
    return (
      <div className="space-y-0.5 text-[11.5px] leading-5">
        {baris.map((item, index) => (
          <p key={index}>{item.value}</p>
        ))}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-[115px_1fr] gap-x-3 gap-y-0.5 text-[11.5px] leading-5">
      {baris.map((item, index) =>
        item.label ? (
          <div key={index} className="contents">
            <span className="text-black/70">{item.label}</span>
            <span className="text-black">{item.value}</span>
          </div>
        ) : (
          <p key={index} className="col-span-2 text-black">{item.value}</p>
        ),
      )}
    </div>
  );
}

function Kompensasi({ model }: { model: ModelDokumen }) {
  const baris = barisKompensasi(model);
  if (baris.length === 0) return null;
  return (
    <div className="my-3 overflow-hidden rounded border border-black/25">
      <table className="w-full border-collapse text-[11px]">
        <thead>
          <tr className="bg-black/5 text-left">
            <th className="border-b border-black/20 px-2.5 py-1.5 font-semibold">Komponen</th>
            <th className="w-20 border-b border-black/20 px-2 py-1.5 text-right font-semibold">Bulan</th>
            <th className="w-36 border-b border-black/20 px-2.5 py-1.5 text-right font-semibold">Nominal</th>
          </tr>
        </thead>
        <tbody>
          {baris.map((item) => (
            <tr key={item.label} className={item.total ? 'font-semibold' : ''}>
              <td className="border-b border-black/10 px-2.5 py-1.5">{item.label}</td>
              <td className="border-b border-black/10 px-2 py-1.5 text-right tabular-nums">
                {item.bulan === undefined ? '-' : formatAngka(item.bulan)}
              </td>
              <td className="border-b border-black/10 px-2.5 py-1.5 text-right tabular-nums">
                {item.nominal === undefined ? '-' : formatRupiah(item.nominal)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="px-2.5 py-1.5 text-[9.5px] leading-4 text-black/70">
        Total UP + UPMK tidak termasuk UPH, uang pisah, dan kewajiban lain yang belum dihitung.
      </p>
    </div>
  );
}

export default function DokumenPaperPreview({ model }: Props) {
  const refs = referensiUnik(model);
  return (
    <article className="mx-auto w-full max-w-[820px] bg-white px-8 py-10 text-black shadow-[0_8px_30px_rgba(15,23,42,0.12)] sm:px-12 sm:py-12">
      {model.bagian
        .filter((item) => item.layout === 'letterhead')
        .map((item) => {
          const baris = item.teks.split('\n').map((x) => x.trim()).filter(Boolean);
          return (
            <header key={item.id} className="mb-4 text-center">
              {baris.map((line, index) => (
                <p
                  key={index}
                  className={
                    index === 0
                      ? 'text-[15px] font-bold uppercase tracking-wide'
                      : 'text-[10.5px] leading-4 text-black/75'
                  }
                >
                  {line}
                </p>
              ))}
              <div className="mt-3 border-t border-black/40" />
            </header>
          );
        })}

      <h1 className="my-4 text-center text-[14px] font-bold uppercase leading-6 tracking-wide">
        {model.judul}
      </h1>

      {model.bagian
        .filter((item) => item.layout !== 'letterhead')
        .map((item) => {
          if (item.layout === 'signature') {
            const baris = item.teks.split('\n');
            return (
              <div key={item.id} className="mt-8 break-inside-avoid text-[11.5px] leading-6">
                {baris.map((teks, index) =>
                  teks.trim() ? (
                    <p key={index}>{teks}</p>
                  ) : (
                    <div key={index} className="h-[22mm]" />
                  ),
                )}
              </div>
            );
          }
          if (item.layout === 'compensation') {
            const pertama = model.bagian.find((x) => x.layout === 'compensation');
            if (pertama?.id !== item.id) return null;
            return <Kompensasi key={item.id} model={model} />;
          }
          if (item.layout === 'assessment') {
            return (
              <div
                key={item.id}
                className="my-3 break-inside-avoid rounded border border-black/20 bg-black/[0.03] px-3 py-2"
              >
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-black/60">
                  Hasil pemeriksaan
                </p>
                <div className="whitespace-pre-line text-[11px] leading-5">{item.teks}</div>
              </div>
            );
          }
          if (item.layout === 'identity') {
            return (
              <section key={item.id} className="my-2 break-inside-avoid">
                <Identitas teks={item.teks} />
              </section>
            );
          }
          if (item.layout === 'clause') {
            return (
              <section key={item.id} className="mt-4 break-inside-avoid">
                <JudulBagian>{item.judul}</JudulBagian>
                <div className="space-y-1.5 text-[11.5px] leading-5">
                  {paragraf(item.teks).map((teks, index) => (
                    <p key={index}>{teks}</p>
                  ))}
                </div>
              </section>
            );
          }
          return (
            <section key={item.id} className="mt-2 break-inside-avoid">
              <div className="space-y-1.5 text-[11.5px] leading-5">
                {paragraf(item.teks).map((teks, index) => (
                  <p key={index}>{teks}</p>
                ))}
              </div>
            </section>
          );
        })}

      {refs.length > 0 && (
        <section className="mt-8 border-t border-black/20 pt-3">
          <h3 className="text-[9px] font-bold uppercase tracking-wide text-black/60">
            Lampiran: Daftar Rujukan Hukum
          </h3>
          <ul className="mt-1 space-y-0.5 text-[9px] leading-4 text-black/70">
            {refs.map((ref) => (
              <li key={ref.iri}>{ref.pasal}</li>
            ))}
          </ul>
          <p className="mt-1 text-[8.5px] text-black/50">
            Lampiran ini bukan bagian dari surat atau perjanjian.
          </p>
        </section>
      )}

      <p className="mt-6 border-t border-black/15 pt-2 text-[8.5px] text-black/55">
        {model.disclaimer}
      </p>
    </article>
  );
}
