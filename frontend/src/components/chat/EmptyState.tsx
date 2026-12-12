import { useEffect, useState } from 'react';

import type { Mode } from '../../types/app';
import { GREETING_ACCENT, GREETING_LEAD, GREETING_SUB } from '../../config/constants';
import { daftarContoh } from '../../services/chatService';
import Composer from './Composer';

type Props = {
  mode: Mode;
  onModeChange: (next: Mode) => void;
  onSend?: (text: string) => void;
};

/** Layar kosong: blob gradien + sapaan + composer di tengah. */
export default function EmptyState({ mode, onModeChange, onSend }: Props) {
  const [contoh, setContoh] = useState<string[]>([]);

  useEffect(() => {
    let aktif = true;
    daftarContoh()
      .then((daftar) => {
        if (aktif) setContoh(daftar);
      })
      .catch(() => {
        if (aktif) setContoh([]);
      });
    return () => {
      aktif = false;
    };
  }, []);

  return (
    <div className="flex min-h-full flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-3xl">
        <div className="flex flex-col items-center text-center">
          <div className="blob h-16 w-16 rounded-full" aria-hidden="true" />
          <h1 className="mt-7 text-[30px] font-semibold leading-tight tracking-tight text-ink sm:text-[38px]">
            {GREETING_LEAD} <span className="text-gold-text">{GREETING_ACCENT}</span>
          </h1>
          <p className="mt-2 text-[14px] text-ink-muted">{GREETING_SUB}</p>
        </div>

        <div className="mt-8">
          <Composer mode={mode} onModeChange={onModeChange} onSend={onSend} autoFocus />
        </div>

        {onSend && contoh.length > 0 && (
          <div className="mt-7">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              Contoh pertanyaan
            </p>
            <div className="flex flex-col gap-1.5">
              {contoh.map((teks) => (
                <button
                  key={teks}
                  type="button"
                  onClick={() => onSend(teks)}
                  className="rounded-lg border border-line bg-surface px-3 py-2 text-left text-[13px] leading-5 text-ink-muted transition hover:border-navy hover:text-ink"
                >
                  {teks}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
