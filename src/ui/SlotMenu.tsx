import { useEffect, useRef } from 'preact/hooks';
import type { ImmuneCellTypeId } from '../data/config';
import type { GameController } from '../game/controller';
import { formatNumber, getLanguage, t } from '../i18n';
import { battlefieldToScreen, SLOT_HIT_RADIUS, type BattlefieldTransform } from '../render/geometry';
import { milestoneProgressText } from './immuneCellView';
import { ApoptosisButton } from './ApoptosisButton';
import { LevelUpButton } from './LevelUpButton';

/** Gap between a Slot's hit circle and its menu, in CSS pixels. */
const MENU_GAP_PX = 6;

/**
 * Small menu next to a Slot tapped on the battlefield, as an HTML overlay over
 * the canvas (accessible and translatable): place an unlocked Immune Cell Type
 * into an empty Slot with one click, or buy the next Level of the Immune Cell
 * in it or trigger its Apoptosis (the menu stays open on the freed Slot). Hovering or focusing a placement option previews that Immune Cell
 * Type's range on the battlefield. Escape or a click elsewhere closes it.
 */
export function SlotMenu({
  controller,
  transform,
  canvasHost,
}: {
  controller: GameController;
  /** Where the battlefield sits in the canvas (same mapping the renderer uses). */
  transform: BattlefieldTransform;
  /** The canvas container: clicks there are left to the renderer (Slot taps, background taps). */
  canvasHost: { readonly current: HTMLElement | null };
}) {
  const menu = useRef<HTMLDivElement>(null);
  const run = controller.run;
  const slotIndex = controller.slotMenuSlotIndex;
  const slot = slotIndex === null ? undefined : run.slots[slotIndex];
  const open = slot !== undefined && run.runEnd === null;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') controller.closeSlotMenu();
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && (menu.current?.contains(target) || canvasHost.current?.contains(target))) return;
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
  const anchor = battlefieldToScreen(transform, slot);
  // Open away from the Lymph Node: to the right of Slots on the right half (and the N/S axis), else to the left.
  const toRight = slot.x >= 0;
  const offset = SLOT_HIT_RADIUS * transform.scale + MENU_GAP_PX;
  const style = { left: `${anchor.x + (toRight ? offset : -offset)}px`, top: `${anchor.y}px` };
  const { immuneCell } = slot;
  const title = t('immuneCells.slot', { number: slot.index + 1 });
  // Leaving one option may follow entering the next; only end the preview this option started.
  const endPreview = (immuneCellTypeId: ImmuneCellTypeId) => {
    if (controller.previewedImmuneCellTypeId === immuneCellTypeId) controller.previewImmuneCellType(null);
  };

  return (
    <div
      ref={menu}
      class={toRight ? 'slot-menu' : 'slot-menu slot-menu-left'}
      style={style}
      role="dialog"
      aria-label={t('immuneCells.slotMenu', { number: slot.index + 1 })}
    >
      <header class="slot-menu-header">
        <span class="slot-name">
          {immuneCell ? `${title} · ${t(`immuneCells.names.${immuneCell.immuneCellTypeId}`)}` : title}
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

      {!immuneCell &&
        run.unlockedImmuneCellTypes.map((immuneCellTypeId) => {
          const cost = run.config.immuneCellTypes[immuneCellTypeId].placementCost;
          return (
            <button
              key={immuneCellTypeId}
              type="button"
              class="slot-action"
              disabled={run.atp < cost}
              onPointerEnter={() => controller.previewImmuneCellType(immuneCellTypeId)}
              onPointerLeave={() => endPreview(immuneCellTypeId)}
              onFocus={() => controller.previewImmuneCellType(immuneCellTypeId)}
              onBlur={() => endPreview(immuneCellTypeId)}
              onClick={() => {
                if (controller.placeImmuneCell(slot.index, immuneCellTypeId).ok) controller.closeSlotMenu();
              }}
            >
              <span>{t(`immuneCells.names.${immuneCellTypeId}`)}</span>
              <span class="slot-cost">{t('immuneCells.cost', { cost: formatNumber(cost, language) })}</span>
            </button>
          );
        })}

      {immuneCell && (
        <>
          <p class="milestone-progress">{milestoneProgressText(run.config, immuneCell.level)}</p>
          <LevelUpButton controller={controller} immuneCell={immuneCell} disabled={false} />
          <ApoptosisButton controller={controller} immuneCell={immuneCell} disabled={false} />
        </>
      )}
    </div>
  );
}
