import type { GameController } from '../game/controller';
import { battlefieldToScreen, SLOT_HIT_RADIUS, type BattlefieldTransform } from '../render/geometry';
import { slotSiteBubble } from './slotSiteView';

/** Gap between a Slot's hit circle and the bubble above it, in CSS pixels. */
const BUBBLE_GAP_PX = 4;

/**
 * A short bubble over the Slot under the pointer on the battlefield (empty,
 * occupied or locked): its Slot Site and bonus, as an HTML overlay like the
 * Slot menu. Not shown over a Slot whose menu is open (the menu says the same).
 */
export function SlotSiteBubble({ controller, transform }: { controller: GameController; transform: BattlefieldTransform }) {
  const run = controller.run;
  const index = controller.hoveredSlotIndex;
  const slot = index === null ? undefined : run.slots[index];
  if (!slot || run.runEnd !== null || transform.scale <= 0 || controller.slotMenuSlotIndex === slot.index) return null;
  const bubble = slotSiteBubble(run.config, slot.slotSite, run.unlockedImmuneCellTypes);
  const anchor = battlefieldToScreen(transform, slot);
  return (
    <div
      class="slot-site-bubble"
      role="tooltip"
      style={{ left: `${anchor.x}px`, top: `${anchor.y - SLOT_HIT_RADIUS * transform.scale - BUBBLE_GAP_PX}px` }}
    >
      <div class="slot-site-bubble-title">{bubble.title}</div>
      {bubble.lines.map((line) => (
        <div key={line} class="slot-site-bubble-line">
          {line}
        </div>
      ))}
    </div>
  );
}
