// Dev-only sound audition page (audition.html, docs/design/audio.md): plays each cue on demand. Not shipped, not translated.
import { heartbeat } from './heartbeat';
import { AMBIENCE_MIX, ambienceTarget, audioCueIds, AudioEngine, melodyMood, type AmbienceMix, type AmbienceParams, type AmbienceState } from './index';

const engine = new AudioEngine({ muted: false, volume: 0.5 });
const container = document.getElementById('cues')!;
const volume = document.getElementById('volume') as HTMLInputElement;

volume.addEventListener('input', () => engine.setSettings({ muted: false, volume: Number(volume.value) / 100 }));

const addButton = (label: string, onClick: () => void) => {
  const button = document.createElement('button');
  button.textContent = label;
  button.addEventListener('click', () => {
    engine.unlock();
    // The first click creates the AudioContext; give it a moment to start running.
    setTimeout(onClick, 30);
  });
  container.append(button);
};

for (const cue of audioCueIds) addButton(cue, () => engine.play(cue));
// Heartbeat at a few HP levels: the engine schedules beats from a per-frame call, so drive it with an animation loop.
let heartbeatHp: number | null = null;
const tickHeartbeat = () => {
  engine.setHeartbeat(heartbeatHp === null ? null : heartbeat(heartbeatHp, true));
  requestAnimationFrame(tickHeartbeat);
};
requestAnimationFrame(tickHeartbeat);
for (const hp of [0.9, 0.5, 0.15]) addButton(`Heartbeat at ${hp * 100} % HP`, () => (heartbeatHp = hp));
addButton('Heartbeat off', () => (heartbeatHp = null));
addButton('Swarm (40 destroyed in 2 s)', () => {
  for (let i = 0; i < 40; i++) setTimeout(() => engine.play('pathogenDestroyed'), Math.random() * 2000);
});

// Ambient loop (M5-4): the engine glides towards the target set each frame, like attachAudio does in the game.
const input = (id: string) => document.getElementById(id) as HTMLInputElement;
const toggle = document.getElementById('ambience-toggle')!;
const pathogens = input('ambience-pathogens');
const targetView = document.getElementById('ambience-target')!;
let ambienceOn = false;
let collapsedAt: number | null = null;
const silent: AmbienceParams = { gain: 0, brightness: 1, thickness: 0, dread: 0 };
const tickAmbience = (timeMs: number) => {
  const state: AmbienceState = {
    screen: input('ambience-memory-tree').checked ? 'memoryTree' : 'run',
    paused: input('ambience-paused').checked,
    bossOnBattlefield: input('ambience-boss').checked,
    pathogensOnBattlefield: Number(pathogens.value),
    secondsSinceCollapse: collapsedAt === null ? null : (timeMs - collapsedAt) / 1000,
  };
  const target = ambienceOn ? ambienceTarget(state) : silent;
  const melody = ambienceOn && input('ambience-melody').checked ? melodyMood(state) : null;
  engine.setAmbience(target, melody);
  targetView.textContent = [...Object.entries(target).map(([key, value]) => `${key}: ${value.toFixed(2)}`), `melody: ${melody ?? 'off'}`].join('\n');
  requestAnimationFrame(tickAmbience);
};
requestAnimationFrame(tickAmbience);
toggle.addEventListener('click', () => {
  engine.unlock();
  ambienceOn = !ambienceOn;
  toggle.textContent = ambienceOn ? 'Stop loop' : 'Start loop';
});
document.getElementById('ambience-collapse')!.addEventListener('click', () => {
  engine.unlock();
  engine.play('collapse');
  collapsedAt = performance.now();
});
pathogens.addEventListener('input', () => (document.getElementById('ambience-pathogens-value')!.textContent = pathogens.value));

// Layer levels: sliders from 0 to 3× the level in the code; the printout is ready to paste into AMBIENCE_MIX (ambienceSynth.ts).
const mix: { -readonly [K in keyof AmbienceMix]: number } = { ...AMBIENCE_MIX };
const mixContainer = document.getElementById('ambience-mix')!;
const mixView = document.getElementById('ambience-mix-values')!;
const showMix = () => {
  mixView.textContent = `export const AMBIENCE_MIX: AmbienceMix = { ${Object.entries(mix)
    .map(([key, value]) => `${key}: ${Number(value.toFixed(3))}`)
    .join(', ')} };`;
};
for (const key of Object.keys(mix) as (keyof AmbienceMix)[]) {
  const label = document.createElement('label');
  const slider = document.createElement('input');
  const value = document.createElement('output');
  slider.type = 'range';
  slider.min = '0';
  slider.max = String(AMBIENCE_MIX[key] * 3);
  slider.step = String(AMBIENCE_MIX[key] / 100);
  slider.value = String(AMBIENCE_MIX[key]);
  value.textContent = slider.value;
  slider.addEventListener('input', () => {
    mix[key] = Number(slider.value);
    value.textContent = mix[key].toFixed(3);
    engine.setAmbienceMix(mix);
    showMix();
  });
  label.append(`${key} `, slider, ' ', value);
  mixContainer.append(label);
}
showMix();
