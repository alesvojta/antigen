import type { GameController } from '../game/controller';
import { t } from '../i18n';
import { discoveryNoticeTitle, unreadBadge } from './immunopediaView';
import { keepFloatingWindowsOut } from './FloatingWindow';
import { useNoticeTimer } from './useNoticeTimer';

/** How long the notice about new Entries stays (it never pauses the game; the time stops while the game is paused). */
const DISCOVERY_NOTICE_MS = 4000;
/** After hovering, the notice stays at least this long. */
const DISCOVERY_NOTICE_MIN_REMAINING_MS = 1000;

/** An open book. */
export function BookIcon() {
  return (
    <svg class="book-icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5Z" />
      <path d="M12 6.5v13" />
      <path class="book-icon-lines" d="M6 8.5c1.6-.1 3 .2 4 .8M6 11.5c1.6-.1 3 .2 4 .8M14 9.3c1-.6 2.4-.9 4-.8M14 12.3c1-.6 2.4-.9 4-.8" />
    </svg>
  );
}

/**
 * The Immunopedia button (book icon) with the unread count badge. `notice`:
 * also show the short notice about new Entries under it (on the battlefield;
 * clicking it opens the first new Entry).
 */
export function ImmunopediaButton({ controller, notice = false }: { controller: GameController; notice?: boolean }) {
  const badge = unreadBadge(controller.immunopedia);
  const label = badge ? `${t('immunopedia.open')}, ${badge.label}` : t('immunopedia.open');
  return (
    <div class="immunopedia-corner" onPointerDown={(event) => event.stopPropagation()}>
      <button
        type="button"
        class="immunopedia-button"
        title={label}
        aria-label={label}
        onClick={(event) => {
          controller.openImmunopedia();
          if (event.detail > 0) event.currentTarget.blur();
        }}
      >
        <BookIcon />
        {badge && (
          <span class="immunopedia-badge" aria-hidden="true">
            {badge.count}
          </span>
        )}
      </button>
      {notice && <DiscoveryNotice controller={controller} />}
    </div>
  );
}

/** "New Immunopedia Entry: Macrophage" for a few seconds; the timer stops while hovered and while the game is paused. */
function DiscoveryNotice({ controller }: { controller: GameController }) {
  const shown = controller.discoveryNotice;
  const id = shown?.id ?? null;
  const hold = useNoticeTimer(id, DISCOVERY_NOTICE_MS, controller.paused, DISCOVERY_NOTICE_MIN_REMAINING_MS, () => controller.dismissDiscoveryNotice());

  return (
    <div class="immunopedia-discovery-area" role="status" aria-live="polite">
      {shown && (
        <button
          type="button"
          class="immunopedia-discovery"
          // Floating windows move out of it while it is shown, like out of the Nudge line (on a narrow battlefield it sits over the Pathogen legend).
          {...keepFloatingWindowsOut}
          {...hold}
          onClick={() => {
            const first = shown.entryIds[0];
            controller.dismissDiscoveryNotice();
            controller.openImmunopedia(first);
          }}
        >
          <BookIcon />
          <span>{discoveryNoticeTitle(shown.entryIds)}</span>
        </button>
      )}
    </div>
  );
}
