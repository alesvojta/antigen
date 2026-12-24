import { Fragment } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { ImmuneCellTypeId } from '../data/config';
import type { GameController } from '../game/controller';
import { formatNumber, getLanguage, t } from '../i18n';
import { battlefieldToScreen, SLOT_HIT_RADIUS, type BattlefieldTransform } from '../render/geometry';
import { antigenPresentationBonus, immuneCellKind, isSupportKind } from '../sim';
import { milestoneProgressText, presentationBadge } from './immuneCellView';
import { DifferentiationChoice } from './DifferentiationChoice';
import { FLOATING_WINDOW_TITLE_SELECTOR } from './FloatingWindow';
import { Hint } from './Hint';
import { ApoptosisButton } from './ApoptosisButton';
import { LevelUpButton } from './LevelUpButton';
import { slotMenuPlacement, type SlotMenuPlacement } from './slotMenuLayout';
import { placementOption, placementUnavailableReason, slotMenuStats, slotSiteHeading, type SlotMenuStat } from './slotSiteView';
import { slotSiteBonus } from '../sim';

/** Gap between a Slot's hit circle and its menu, in CSS pixels. */
const MENU_GAP_PX = 6;
/** Space the menu keeps from the battlefield's edges, in CSS pixels. */
const MENU_MARGIN_PX = 8;

/**
 * Small menu next to a Slot tapped on the battlefield, as an HTML overlay over
 * the canvas (accessible and translatable): place an unlocked Immune Cell Type
 * into an empty Slot with one click, or buy the next Level of the Immune Cell
 * in it, choose its Differentiation below the Level up button while that
 * choice is open, or trigger its Apoptosis (the menu stays open on the freed
 * Slot). Hovering or focusing a placement option previews that Immune Cell
 * Type's range on the battlefield. Escape or a click elsewhere closes it.
 * Under the header it names the Slot Site and its bonus (for the Immune Cell
 * in the Slot, or for fighting Immune Cells); each placement option and the
 * Immune Cell in the Slot show short stats with that bonus included.
 *
 * It is fitted to the battlefield once, when it opens (or its Slot or the
 * battlefield size changes), then stays put: content that appears while it is
 * open (the Differentiation choice at the Differentiation Level) grows it
 * downward, so the Level up button never moves under a clicking cursor. What
 * does not fit below scrolls inside the menu until it is opened again.
 */
export function SlotMenu({
  controller,
  transform,
  area,
  canvasHost,
}: {
  controller: GameController;
  /** Where the battlefield sits in the canvas (same mapping the renderer uses). */
  transform: BattlefieldTransform;
  /** Size of the battlefield area the menu is positioned in, in CSS pixels. */
  area: { readonly width: number; readonly height: number };
  /** The canvas container: clicks there are left to the renderer (Slot taps, background taps). */
  canvasHost: { readonly current: HTMLElement | null };
}) {
  const menu = useRef<HTMLDivElement>(null);
  const run = controller.run;
  const slotIndex = controller.slotMenuSlotIndex;
  const slot = slotIndex === null ? undefined : run.slots[slotIndex];
  const open = slot !== undefined && run.runEnd === null;
  // The fit is kept while this key holds; a new Slot or battlefield size refits.
  const placementKey = open ? `${slotIndex}|${area.width}x${area.height}` : null;
  const [placement, setPlacement] = useState<{ key: string; value: SlotMenuPlacement } | null>(null);
  const fitted = placement !== null && placement.key === placementKey ? placement.value : null;

  useLayoutEffect(() => {
    if (placementKey === null || !slot) {
      // Closed: forget the fit, so opening again fits anew.
      if (placement !== null) setPlacement(null);
      return;
    }
    if (fitted || !menu.current || transform.scale <= 0) return;
    const toRight = slot.x >= 0;
    setPlacement({
      key: placementKey,
      value: slotMenuPlacement({
        anchor: battlefieldToScreen(transform, slot),
        // Open away from the Lymph Node: to the right of Slots on the right half (and the N/S axis), else to the left.
        side: toRight ? 'right' : 'left',
        offset: SLOT_HIT_RADIUS * transform.scale + MENU_GAP_PX,
        menuHeight: menu.current.offsetHeight,
        minMenuWidth: parseFloat(getComputedStyle(menu.current).minWidth) || 0,
        area,
        margin: MENU_MARGIN_PX,
      }),
    });
  });

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') controller.closeSlotMenu();
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && (menu.current?.contains(target) || canvasHost.current?.contains(target))) return;
      // Dragging a floating window (or collapsing it) is no click elsewhere.
      if (target instanceof Element && target.closest(FLOATING_WINDOW_TITLE_SELECTOR)) return;
      controller.closeSlotMenu();
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open, controller, canvasHost]);

  if (!open || transform.scale <= 0) return null;

  const language = getLanguage();
  // Until fitted (the first layout after opening), the menu is laid out unconstrained and hidden, to be measured.
  const style = fitted
    ? {
        ...(fitted.side === 'right' ? { left: `${fitted.x}px` } : { right: `${area.width - fitted.x}px` }),
        top: `${fitted.top}px`,
        maxHeight: `${fitted.maxHeight}px`,
      }
    : { left: '0px', top: '0px', visibility: 'hidden' };
  const { immuneCell } = slot;
  const { config } = run;
  const kind = immuneCell ? immuneCellKind(immuneCell) : null;
  const siteBonus = kind ? slotSiteBonus(config, slot.slotSite, kind) : null;
  // A fighting Immune Cell boosted by a Dendritic Cell nearby says so; the stats above already include the boost.
  const badge =
    immuneCell && !isSupportKind(immuneCellKind(immuneCell)) ? presentationBadge(antigenPresentationBonus(run, slot.index)) : null;
  const presentationBonus = immuneCell ? antigenPresentationBonus(run, slot.index) : 0;
  const title = t('immuneCells.slot', { number: slot.index + 1 });
  // Leaving one option may follow entering the next; only end the preview this option started.
  const endPreview = (immuneCellTypeId: ImmuneCellTypeId) => {
    if (controller.previewedImmuneCellTypeId === immuneCellTypeId) controller.previewImmuneCellType(null);
  };

  return (
    <div
      ref={menu}
      class={immuneCell ? 'slot-menu slot-menu-occupied' : 'slot-menu'}
      style={style}
      role="dialog"
      aria-label={t('immuneCells.slotMenu', { number: slot.index + 1 })}
    >
      <header class="slot-menu-header">
        <span class="slot-name">
          {immuneCell ? `${title} · ${t(`immuneCells.names.${immuneCellKind(immuneCell)}`)}` : title}
        </span>
        <button
          type="button"
          class="slot-menu-close"
          aria-label={t('immuneCells.closeMenu')}
          title={t('immuneCells.closeMenu')}
          onClick={() => controller.closeSlotMenu()}
        >
          ×
        </button>
      </header>
      <p class="slot-site-heading">
        {siteBonus ? slotSiteHeading(config, slot.slotSite, siteBonus) : slotSiteHeading(config, slot.slotSite)}
      </p>

      {!immuneCell &&
        run.unlockedImmuneCellTypes.map((immuneCellTypeId) => {
          const cost = config.immuneCellTypes[immuneCellTypeId].placementCost;
          const option = placementOption(config, immuneCellTypeId, slot.slotSite);
          // Unaffordable options stay focusable (aria-disabled, not disabled), so keyboard users reach them and hear why.
          const unavailable = placementUnavailableReason(cost, run.atp);
          const reasonId = `slot-option-reason-${immuneCellTypeId}`;
          return (
            <Fragment key={immuneCellTypeId}>
              <button
                type="button"
                class="slot-action slot-option"
                aria-disabled={unavailable ? 'true' : undefined}
                aria-describedby={unavailable ? reasonId : undefined}
                onPointerEnter={() => controller.previewImmuneCellType(immuneCellTypeId)}
                onPointerLeave={() => endPreview(immuneCellTypeId)}
                onFocus={() => controller.previewImmuneCellType(immuneCellTypeId)}
                onBlur={() => endPreview(immuneCellTypeId)}
                onClick={() => {
                  if (unavailable) return;
                  if (controller.placeImmuneCell(slot.index, immuneCellTypeId).ok) controller.closeSlotMenu();
                }}
              >
                <span>{t(`immuneCells.names.${immuneCellTypeId}`)}</span>
                <span class="slot-cost">{t('immuneCells.cost', { cost: formatNumber(cost, language) })}</span>
                <SlotMenuStatLine stats={option.stats} note={option.stats.some((item) => item.boosted) ? null : option.bonus} />
              </button>
              {unavailable && (
                <span id={reasonId} class="visually-hidden">
                  {unavailable}
                </span>
              )}
            </Fragment>
          );
        })}

      {immuneCell && kind && siteBonus && (
        <>
          <SlotMenuStatLine stats={slotMenuStats(kind, immuneCell, siteBonus, presentationBonus)} note={null} />
          <p class="milestone-progress">
            {milestoneProgressText(run.config, immuneCell.level, immuneCellKind(immuneCell))}
            {badge && (
              <Hint class="hint-block" text={badge.hint}>
                <span class="presentation-badge">{badge.label}</span>
              </Hint>
            )}
          </p>
          <LevelUpButton controller={controller} immuneCell={immuneCell} disabled={false} />
          <DifferentiationChoice controller={controller} immuneCell={immuneCell} disabled={false} />
          <ApoptosisButton controller={controller} immuneCell={immuneCell} disabled={false} />
        </>
      )}
    </div>
  );
}

/**
 * Short stats of an Immune Cell in this Slot (Slot Site bonus included), the
 * boosted one highlighted; `note` follows them (e.g. "no effect" for a
 * Dendritic Cell on a Slot Site that does nothing for it).
 */
function SlotMenuStatLine({ stats, note }: { stats: readonly SlotMenuStat[]; note: string | null }) {
  return (
    <span class="slot-menu-stats">
      {stats.map((item, i) => (
        <span key={item.key} class={item.boosted ? 'slot-menu-stat boosted' : 'slot-menu-stat'}>
          {i > 0 && ' · '}
          {item.text}
          {item.boosted && <span aria-hidden="true"> ▲</span>}
        </span>
      ))}
      {note && <span class="slot-menu-stat-note"> · {note}</span>}
    </span>
  );
}
