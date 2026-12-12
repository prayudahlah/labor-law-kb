import { APP_NAME_ACCENT, APP_NAME_MAIN, SIDEBAR_TAGLINE } from '../../config/constants';
import { cx } from '../../lib/cx';
import type { RecentsApi } from '../../hooks/useRecents';
import { IconLogo, IconPlus } from '../common/icons';
import FilterChips from './FilterChips';
import RecentsList from './RecentsList';
import SearchBox from './SearchBox';

type Props = {
  recents: RecentsApi;
  activeId: string | null;
  onOpen: (id: string) => void;
  onHapus: (id: string) => void;
  onHapusSemua: () => void;
  onNewChat: () => void;
  open?: boolean;
  onClose?: () => void;
};

export default function Sidebar({
  recents,
  activeId,
  onOpen,
  onHapus,
  onHapusSemua,
  onNewChat,
  open = false,
  onClose,
}: Props) {
  return (
    <aside
      className={cx(
        'fixed inset-y-0 left-0 z-40 flex h-full w-[284px] shrink-0 flex-col border-r border-line bg-surface-muted transition-transform lg:static lg:z-auto lg:translate-x-0',
        open ? 'translate-x-0' : '-translate-x-full',
      )}
    >
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup menu"
          className="absolute right-2 top-2 rounded-lg border border-line bg-surface px-2 py-1 text-[11px] text-ink-muted lg:hidden"
        >
          Tutup
        </button>
      )}
      <div className="px-4 pt-4">
        {/* Logo */}
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-navy text-ink-inverse">
            <IconLogo className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <div className="text-[15px] font-semibold">
              <span className="text-ink">{APP_NAME_MAIN}</span>
              <span className="text-gold-text">{APP_NAME_ACCENT}</span>
            </div>
            <div className="text-[11px] text-ink-muted">{SIDEBAR_TAGLINE}</div>
          </div>
        </div>

        {/* New Chat */}
        <button
          type="button"
          onClick={onNewChat}
          className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg bg-navy px-3 py-2 text-[13px] font-medium text-ink-inverse shadow-card transition hover:bg-navy-hover"
        >
          <IconPlus className="h-4 w-4" />
          New Chat
        </button>

        {/* Penyaring recents */}
        <div className="mt-3">
          <FilterChips value={recents.filter} onChange={recents.setFilter} />
        </div>

        {/* Pencarian */}
        <div className="mt-2.5">
          <SearchBox value={recents.query} onChange={recents.setQuery} />
        </div>
      </div>

      {/* Recents */}
      <div className="scroll-slim min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <RecentsList
          groups={recents.terlihat}
          adaRiwayat={recents.items.length > 0}
          loading={recents.loading}
          activeId={activeId}
          filter={recents.filter}
          query={recents.query}
          onOpen={onOpen}
          onHapus={onHapus}
          onHapusSemua={onHapusSemua}
        />
      </div>
    </aside>
  );
}
