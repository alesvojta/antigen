/**
 * Gestures that allow sound (docs/design/audio.md: Technika). A finger touching
 * down (`pointerdown`, `touchstart`) is not one: iOS allows sound only once it
 * lifts. `touchend` and `click` back up `pointerup`.
 */
const UNLOCK_EVENTS = ['pointerup', 'touchend', 'click', 'keydown'] as const;

/** Unlocks audio on every user gesture (autoplay policy; a stopped context resumes too). */
export function unlockAudioOnGesture(engine: { unlock(): void }, target: EventTarget = window): void {
  const unlock = () => engine.unlock();
  // Capture: a handler that stops the event must not keep the game silent.
  for (const type of UNLOCK_EVENTS) target.addEventListener(type, unlock, { capture: true });
}

/** Resumes a context that is not playing: `suspended`, or Safari's `interrupted` (a call, a locked screen, another app). */
export function resumeStoppedAudio(ctx: { readonly state: string; resume(): Promise<void> }): void {
  if (ctx.state === 'running' || ctx.state === 'closed') return;
  // Refused: the next gesture tries again.
  ctx.resume().catch(() => {});
}
