// Dev-only sound audition page (audition.html, docs/design/audio.md): plays each cue on demand. Not shipped, not translated.
import { heartbeat } from './heartbeat';
import { AMBIENCE_MIX, ambienceTarget, AUDIO_MIX, audioCueIds, AudioEngine, audioGroups, melodyMood, type AmbienceMix, type AmbienceParams, type AmbienceState, type AudioCue, type AudioMix } from './index';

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

// Mix (M5-4): group sliders from 0 to 3× AUDIO_MIX, live; the printout is ready to paste into mix.ts.
const groupMix: { -readonly [K in keyof AudioMix]: number } = { ...AUDIO_MIX };
const groupView = document.getElementById('mix-values')!;
const showGroupMix = () => {
  groupView.textContent = `export const AUDIO_MIX: AudioMix = { ${audioGroups.map((group) => `${group}: ${Number(groupMix[group].toFixed(2))}`).join(', ')} };`;
};
for (const group of audioGroups) {
  const label = document.createElement('label');
  const slider = document.createElement('input');
  const value = document.createElement('output');
  slider.type = 'range';
  slider.min = '0';
  slider.max = String(AUDIO_MIX[group] * 3);
  slider.step = String(AUDIO_MIX[group] / 100);
  slider.value = String(AUDIO_MIX[group]);
  value.textContent = `${AUDIO_MIX[group]} (0.0 dB)`;
  slider.addEventListener('input', () => {
    groupMix[group] = Number(slider.value);
    const db = 20 * Math.log10(groupMix[group] / AUDIO_MIX[group]);
    value.textContent = `${groupMix[group].toFixed(2)} (${Number.isFinite(db) ? `${db >= 0 ? '+' : ''}${db.toFixed(1)}` : '−∞'} dB)`;
    engine.unlock();
    engine.setMix(groupMix);
    showGroupMix();
  });
  label.append(`${group} `, slider, ' ', value);
  document.getElementById('mix-groups')!.append(label);
}
showGroupMix();

// Scenarios: each schedules its sounds on timers and sets the loop's state and the heartbeat; they repeat until stopped.
interface Scenario {
  readonly name: string;
  readonly boss?: boolean;
  readonly pathogens: number;
  readonly heartbeatHp?: number;
  /** Per second of destroyed Pathogens: [min, max]. */
  readonly swarm?: readonly [number, number];
  /** Other cues: each repeats at a random gap in [min, max] seconds, the first after `first`. */
  readonly cues?: readonly { cue: AudioCue; gap: readonly [number, number]; first: number }[];
}
const scenarios: readonly Scenario[] = [
  { name: 'Calm', pathogens: 5, cues: [{ cue: 'levelPurchased', gap: [2, 5], first: 1 }, { cue: 'immuneCellPlaced', gap: [5, 9], first: 3 }] },
  { name: 'Swarm', pathogens: 120, swarm: [8, 15], cues: [{ cue: 'levelPurchased', gap: [3, 6], first: 2 }] },
  { name: 'Boss Wave', boss: true, pathogens: 80, swarm: [6, 12], cues: [{ cue: 'bossWave', gap: [9, 9], first: 0.2 }, { cue: 'bossDefeated', gap: [9, 9], first: 6 }] },
  { name: 'Low HP', pathogens: 60, heartbeatHp: 0.15, swarm: [6, 12] },
  { name: 'Big moment', pathogens: 150, heartbeatHp: 0.5, swarm: [8, 15], cues: [{ cue: 'feverCast', gap: [6, 6], first: 0.5 }, { cue: 'milestoneReached', gap: [4, 7], first: 2.5 }] },
];
let timers: number[] = [];
const playing = document.getElementById('mix-playing')!;
const random = ([min, max]: readonly [number, number]) => min + Math.random() * (max - min);
const repeat = (first: number, gap: () => number, play: () => void) => {
  const next = (delay: number) => {
    const timer = window.setTimeout(() => {
      timers = timers.filter((other) => other !== timer);
      play();
      next(gap());
    }, delay * 1000);
    timers.push(timer);
  };
  next(first);
};
const stopScenario = () => {
  for (const timer of timers) clearTimeout(timer);
  timers = [];
  heartbeatHp = null;
  ambienceOn = false;
  toggle.textContent = 'Start loop';
  input('ambience-boss').checked = false;
  playing.textContent = 'Stopped';
};
const setPathogens = (count: number) => {
  pathogens.value = String(count);
  document.getElementById('ambience-pathogens-value')!.textContent = pathogens.value;
};
const scenarioButtons = document.getElementById('mix-scenarios')!;
const scenarioButton = (label: string, onClick: () => void) => {
  const button = document.createElement('button');
  button.textContent = label;
  button.addEventListener('click', () => {
    engine.unlock();
    onClick();
  });
  scenarioButtons.append(button);
};
for (const scenario of scenarios) {
  scenarioButton(scenario.name, () => {
    stopScenario();
    playing.textContent = `Playing: ${scenario.name}`;
    ambienceOn = true;
    toggle.textContent = 'Stop loop';
    collapsedAt = null;
    input('ambience-paused').checked = false;
    input('ambience-memory-tree').checked = false;
    input('ambience-boss').checked = scenario.boss ?? false;
    setPathogens(scenario.pathogens);
    heartbeatHp = scenario.heartbeatHp ?? null;
    const { swarm } = scenario;
    if (swarm) repeat(0.1, () => 1 / random(swarm), () => engine.play('pathogenDestroyed'));
    for (const { cue, gap, first } of scenario.cues ?? []) repeat(first, () => random(gap), () => engine.play(cue));
  });
}
scenarioButton('Stop', stopScenario);
