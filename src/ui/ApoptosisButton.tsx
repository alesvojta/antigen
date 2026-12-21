import { useEffect, useRef, useState } from 'preact/hooks';
import type { GameController } from '../game/controller';
import { apoptosisRefund, type ImmuneCell } from '../sim';
import { apoptosisButtonText } from './immuneCellView';

/** How long the button waits for the confirming second click. */
const CONFIRM_TIMEOUT_MS = 3000;

/**
 * Triggers Apoptosis of an Immune Cell (GLOSSARY: Apoptosis). Against stray
 * clicks it takes two: the first turns it into a confirmation showing the ATP
 * returned, the second confirms. The confirmation lapses after a few seconds,
 * on a click or focus elsewhere, and when the button goes away (menu closed).
 * Shared by the Slot menu on the battlefield and the side panel.
 */
export function ApoptosisButton({
  controller,
  immuneCell,
  disabled,
}: {
  controller: GameController;
  immuneCell: ImmuneCell;
  disabled: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const run = controller.run;

  // A different Immune Cell in the same place (e.g. after Apoptosis and a new placement) starts unconfirmed.
  useEffect(() => setConfirming(false), [immuneCell.id]);

  useEffect(() => {
    if (!confirming) return;
    const timer = setTimeout(() => setConfirming(false), CONFIRM_TIMEOUT_MS);
    const onPointerDown = (event: PointerEvent) => {
      if (!button.current?.contains(event.target as Node | null)) setConfirming(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [confirming]);

  const { label, hint } = apoptosisButtonText(run.config, apoptosisRefund(run, immuneCell.slotIndex), confirming);
  return (
    <button
      ref={button}
      type="button"
      class={confirming ? 'slot-action apoptosis-action confirming' : 'slot-action apoptosis-action'}
      disabled={disabled}
      title={hint}
      onBlur={() => setConfirming(false)}
      onClick={() => {
        if (!confirming) {
          setConfirming(true);
          return;
        }
        setConfirming(false);
        controller.triggerApoptosis(immuneCell.slotIndex);
      }}
    >
      <span>{label}</span>
    </button>
  );
}
