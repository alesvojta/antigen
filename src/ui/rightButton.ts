const RIGHT_BUTTON = 2;

/**
 * The right mouse button does nothing in the game: no browser menu (nor the
 * one of a long touch) and no press on the battlefield, where Pixi would take
 * it for a tap. Text fields keep their menu, for pasting an exported save.
 * Listens on the window in the capture phase, before any other handler.
 */
export function disableRightButton(target: Window = window): void {
  target.addEventListener('contextmenu', (event) => {
    if (!isTextField(event.target)) event.preventDefault();
  }, { capture: true });
  target.addEventListener('pointerdown', (event) => {
    if (event.button === RIGHT_BUTTON) event.stopImmediatePropagation();
  }, { capture: true });
}

function isTextField(target: EventTarget | null): boolean {
  return target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement;
}
