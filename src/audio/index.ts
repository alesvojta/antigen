import type { GameController } from '../game/controller';
import { audioCues, takeAudioSnapshot, type AudioSnapshot } from './cues';
import type { AudioEngine } from './engine';
import { heartbeat } from './heartbeat';

export { AudioEngine } from './engine';
export { audioCueIds, type AudioCue } from './cues';

/**
 * Plays the cues for what changed in the Run each frame (docs/design/audio.md:
 * Technika) and the Lymph Node's heartbeat. Reads sim state only, like the renderer. Returns an unsubscribe function.
 */
export function attachAudio(controller: GameController, engine: AudioEngine): () => void {
  let previous: AudioSnapshot | null = null;
  return controller.onFrame((run) => {
    const next = takeAudioSnapshot(run);
    for (const cue of audioCues(previous, next)) engine.play(cue);
    previous = next;
    const running = run.runEnd === null && !controller.paused;
    engine.setHeartbeat(heartbeat(run.lymphNode.hp / run.lymphNode.maxHp, running));
  });
}

/** Unlocks audio on every user gesture (autoplay policy; a suspended context resumes too). */
export function unlockAudioOnGesture(engine: AudioEngine, target: EventTarget = window): void {
  const unlock = () => engine.unlock();
  target.addEventListener('pointerdown', unlock);
  target.addEventListener('keydown', unlock);
}
