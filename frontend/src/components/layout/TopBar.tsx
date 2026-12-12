import { APP_TAGLINE } from '../../config/constants';
import { IconPlus } from '../common/icons';
import HealthDot from '../common/HealthDot';
import type { HealthStatus } from '../../types/app';

type Props = { health: HealthStatus; onNewChat: () => void; onMenu?: () => void };

export default function TopBar({ health, onNewChat, onMenu }: Props) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line bg-surface px-4">
      <div className="flex min-w-0 items-center gap-2">
        {onMenu && (
          <button
            type="button"
            onClick={onMenu}
            aria-label="Buka menu"
            className="rounded-lg border border-line-strong bg-surface px-2 py-1 text-[12px] font-medium text-ink lg:hidden"
          >
            Menu
          </button>
        )}
        <p className="hidden min-w-0 truncate text-[12.5px] text-ink-muted sm:block">{APP_TAGLINE}</p>
      </div>

      <div className="flex items-center gap-2">
        <HealthDot status={health} />
        <button
          type="button"
          onClick={onNewChat}
          aria-label="New Chat"
          className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-navy px-2 py-1.5 text-[12.5px] font-medium text-ink-inverse transition hover:bg-navy-hover sm:px-3"
        >
          <IconPlus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">New Chat</span>
        </button>
      </div>
    </header>
  );
}
