import { Fragment } from 'react';

import { formatAngka, formatRupiah } from '../../lib/text';
import {
  barisIdentitas,
  barisKompensasi,
  blokTandaTangan,
  paragraf,
  referensiUnik,
  type BagianModel,
  type ModelDokumen,
} from '../../lib/komposisiDokumen';

type Props = {
  model: ModelDokumen;
};

function MetaTengah({ baris, tebalPertama = false }: { baris: string[]; tebalPertama?: boolean }) {
  return (
    <div className="mb-3 text-center">
      {baris.map((teks, index) => (
        <p
          key={index}
          className={
            tebalPertama && index === 0
              ? 'text-[12px] font-bold uppercase tracking-wide'
              : 'text-[11px] leading-5'
          }
        >
          {teks}
        </p>
      ))}
    </div>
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
            <span className="text-black/75">{item.label}</span>
            <span className="text-black">{item.value}</span>
          </div>
        ) : (
          <p key={index} className="col-span-2 text-black">
            {item.value}
          </p>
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
    </div>
  );
}

function TandaTangan({ item, model }: { item: BagianModel; model: ModelDokumen }) {
  const blok = blokTandaTangan(item.teks, model.posisiTandaTangan);

  const isi = (baris: string[]) =>
    baris.map((teks, index) =>
      teks ? (
        <p key={index}>{teks}</p>
      ) : (
        <div key={index} className="h-[18mm]" />
      ),
    );

  if (blok.kanan) {
    return (
      <div className="mt-8 grid break-inside-avoid grid-cols-2 gap-8 text-[11.5px] leading-6">
        <div>{isi(blok.kiri)}</div>
        <div>{isi(blok.kanan)}</div>
      </div>
    );
  }

  return (
    <div
      className={
        model.posisiTandaTangan === 'kiri'
          ? 'mt-8 w-1/2 break-inside-avoid text-[11.5px] leading-6'
          : 'mt-8 ml-auto w-1/2 break-inside-avoid text-right text-[11.5px] leading-6'
      }
    >
      {isi(blok.kiri)}
    </div>
  );
}

function Klausul({ item }: { item: BagianModel }) {
  const isi = paragraf(item.teks);
  if (isi.length === 0) {
    return (
      <p className="mb-1 pl-6 -indent-6 text-justify text-[11.5px] leading-5">
        <span className="font-bold">
          {item.nomor}. {item.judul}.
        </span>
      </p>
    );
  }
  return (
    <div className="mb-1">
      <p className="pl-6 -indent-6 text-justify text-[11.5px] leading-5">
        <span className="font-bold">
          {item.nomor}. {item.judul}.
        </span>{' '}
        {isi[0]}
      </p>
      {isi.slice(1).map((teks, index) => (
        <p key={index} className="pl-6 text-justify text-[11.5px] leading-5">
          {teks}
        </p>
      ))}
    </div>
  );
}

function Bagian({ item, model }: { item: BagianModel; model: ModelDokumen }) {
  if (item.layout === 'letterhead') {
    const baris = item.teks.split('\n').map((x) => x.trim()).filter(Boolean);
    return (
      <header className="mb-4 text-center">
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
  }
  if (item.layout === 'meta') {
    return (
      <div className="mb-4 space-y-0.5 text-[10.5px] leading-4 text-black/80">
        {item.teks.split('\n').map((x, index) => (
          <p key={index}>{x}</p>
        ))}
      </div>
    );
  }
  if (item.layout === 'title_meta') {
    return <MetaTengah baris={item.meta ?? []} tebalPertama />;
  }
  if (item.layout === 'opening') {
    return (
      <section className="break-inside-avoid">
        {item.meta?.length ? <MetaTengah baris={item.meta} /> : null}
        <div className="space-y-1.5 text-[11.5px] leading-5">
          {paragraf(item.teks).map((teks, index) => (
            <p key={index} className="text-justify">{teks}</p>
          ))}
        </div>
      </section>
    );
  }
  if (item.layout === 'identity') {
    return (
      <section className="my-2 break-inside-avoid">
        <Identitas teks={item.teks} />
      </section>
    );
  }
  if (item.layout === 'clause') {
    return <Klausul item={item} />;
  }
  if (item.layout === 'compensation') {
    const pertama = model.bagian.find((x) => x.layout === 'compensation');
    if (pertama?.id !== item.id) return null;
    return <Kompensasi model={model} />;
  }
  if (item.layout === 'signature') {
    return <TandaTangan item={item} model={model} />;
  }
  if (item.layout === 'verification') {
    return null;
  }
  return (
    <section className="my-1 break-inside-avoid">
      <div className="space-y-1.5 text-[11.5px] leading-5">
        {paragraf(item.teks).map((teks, index) => (
          <p key={index} className={model.profil === 'surat' ? '' : 'text-justify'}>
            {teks}
          </p>
        ))}
      </div>
    </section>
  );
}

export default function DokumenPaperPreview({ model }: Props) {
  const refs = referensiUnik(model);
  const verifikasi = model.bagian.filter((item) => item.layout === 'verification');
  const anchorAda = model.bagian.some((item) => item.id === model.judulSebelumId);
  let judulTampil = !model.judulSebelumId || !anchorAda;
  const judul = (
    <h1 className="my-4 text-center text-[14px] font-bold uppercase leading-6 tracking-wide">
      {model.judul}
    </h1>
  );

  return (
    <article className="dokumen-serif mx-auto w-full max-w-[820px] bg-white px-8 py-10 text-black shadow-[0_8px_30px_rgba(15,23,42,0.12)] sm:px-12 sm:py-12">
      {judulTampil ? judul : null}
      {model.bagian.map((item) => {
        const tampilJudul = !judulTampil && item.id === model.judulSebelumId;
        if (tampilJudul) judulTampil = true;
        return (
          <Fragment key={item.id}>
            {tampilJudul ? judul : null}
            <Bagian item={item} model={model} />
          </Fragment>
        );
      })}

      {verifikasi.length > 0 && (
        <section className="mt-6 break-inside-avoid border-t border-black/15 pt-2">
          <h3 className="text-[9px] font-bold uppercase tracking-wide text-black/60">
            Catatan verifikasi
          </h3>
          <div className="mt-1 space-y-0.5 text-[9.5px] leading-4 text-black/75">
            {verifikasi.map((item) => (
              <div key={item.id} className="whitespace-pre-line">{item.teks}</div>
            ))}
            <p>Catatan ini bukan bagian dari surat.</p>
          </div>
        </section>
      )}

      {refs.length > 0 && (
        <section className="mt-4 border-t border-black/20 pt-2">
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

      <p className="mt-5 border-t border-black/15 pt-2 text-[8.5px] text-black/55">
        {model.disclaimer}
      </p>
    </article>
  );
}
