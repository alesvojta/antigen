import type { GameController } from '../game/controller';
import { ambienceTarget, type AmbienceScreen } from './ambience';
import { audioCues, takeAudioSnapshot, type AudioSnapshot } from './cues';
import type { AudioEngine } from './engine';
import { heartbeat } from './heartbeat';
import { melodyMood } from './melody';

export { AudioEngine } from './engine';
export { audioCueIds, type AudioCue } from './cues';
export { ambienceTarget, type AmbienceParams, type AmbienceState } from './ambience';
export { AMBIENCE_MIX, type AmbienceMix } from './ambienceSynth';
export { melodyMood, type MelodyMood } from './melody';
export { AUDIO_MIX, audioGroups, type AudioGroup, type AudioMix } from './mix';

/**
 * Plays the cues for what changed in the Run each frame (docs/design/audio.md:
 * Technika), the Lymph Node's heartbeat and the ambient loop (M5-4). Reads sim
 * state only, like the renderer. Returns an unsubscribe function.
 */
export function attachAudio(controller: GameController, engine: AudioEngine): () => void {
  let previous: AudioSnapshot | null = null;
  /** Real seconds since the last Collapse cue (the loop waits for the flatline); null if none. */
  let secondsSinceCollapse: number | null = null;
  return controller.onFrame((run, frameSeconds) => {
    const next = takeAudioSnapshot(run);
    const cues = audioCues(previous, next);
    for (const cue of cues) engine.play(cue);
    previous = next;
    const running = run.runEnd === null && !controller.paused;
    engine.setHeartbeat(heartbeat(run.lymphNode.hp / run.lymphNode.maxHp, running));

    if (cues.includes('collapse')) secondsSinceCollapse = 0;
    else if (secondsSinceCollapse !== null) secondsSinceCollapse += frameSeconds;
    const screen: AmbienceScreen = controller.nextRunWaiting ? 'memoryTree' : run.runEnd ? 'runEnd' : 'run';
    const ambience = {
      screen,
      paused: controller.paused,
      bossOnBattlefield: next.bossOnBattlefield,
      pathogensOnBattlefield: next.pathogensOnBattlefield,
      secondsSinceCollapse,
    };
    engine.setAmbience(ambienceTarget(ambience), melodyMood(ambience));
  });
}

/** Unlocks audio on every user gesture (autoplay policy; a suspended context resumes too). */
export function unlockAudioOnGesture(engine: AudioEngine, target: EventTarget = window): void {
  const unlock = () => engine.unlock();
  target.addEventListener('pointerdown', unlock);
  target.addEventListener('keydown', unlock);
}
