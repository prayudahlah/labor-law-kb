import type { ChatResponse } from '../../types/api';
import CardShell from './CardShell';
import { IconChat } from '../common/icons';

type Props = { payload: ChatResponse; onPilih: (teks: string) => void };

export default function ContohPertanyaanCard({ payload, onPilih }: Props) {
  const contoh = payload.pilihan ?? [];

  if (contoh.length === 0) return null;

  return (
    <CardShell
      title="Contoh pertanyaan"
      icon={<IconChat className="h-3.5 w-3.5" />}
    >
      <div className="flex flex-col gap-1.5">
        {contoh.map((teks) => (
          <button
            key={teks}
            type="button"
            onClick={() => onPilih(teks)}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-left text-[13px] leading-5 text-ink transition hover:border-navy hover:bg-surface-muted"
          >
            {teks}
          </button>
        ))}
      </div>
    </CardShell>
  );
}
