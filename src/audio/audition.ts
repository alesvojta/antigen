// Dev-only sound audition page (audition.html, docs/design/audio.md): plays each cue on demand. Not shipped, not translated.
import { heartbeat } from './heartbeat';
import { audioCueIds, AudioEngine } from './index';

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
