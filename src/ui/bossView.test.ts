import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { config as realConfig } from '../data/config';
import { setLanguage } from '../i18n';
import { createRun, noAdaptations, type BossDefeat, type Mutation, type Vaccination } from '../sim';
import { pinBoss } from '../test/pinnedBoss';
import { bossesDefeatedStat, runNotice } from './bossView';

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

const config = pinBoss(realConfig);
const waveStart = (wave: number) => (wave - 1) * config.waves.durationSeconds;
const mutationAt = (wave: number): Mutation => ({ wave, changes: { phagocytosis: 0.04, chemical: 0, targeted: 0 }, slowdown: 0 });
const defeatAt = (wave: number, defeatedAtSeconds: number): BossDefeat => ({
  wave,
  pathogenTypeId: 'schistosoma',
  spawnedAtSeconds: waveStart(wave),
  defeatedAtSeconds,
});

const vaccinationAt = (wave: number, atSeconds: number): Vaccination => ({ wave, atSeconds, damageType: 'chemical', resistanceDrop: 0.15 });

/** A Run of the pinned config in `wave`, `seconds` into it, with the given latest events (no simulation). */
const runWith = (
  wave: number,
  seconds: number,
  events: { mutation?: Mutation; bossWave?: number; defeats?: BossDefeat[]; vaccination?: Vaccination },
) => {
  const run = createRun(config, 1);
  Object.assign(run, {
    wave,
    elapsedSeconds: waveStart(wave) + seconds,
    lastMutation: events.mutation ?? null,
    lastBossWave: events.bossWave ? { wave: events.bossWave, pathogenTypeId: 'schistosoma' } : null,
    bossDefeats: events.defeats ?? [],
    lastVaccination: events.vaccination ?? null,
  });
  return run;
};

describe('runNotice', () => {
  it('shows nothing before any event', () => {
    expect(runNotice(runWith(1, 3, {}), noAdaptations)).toBeNull();
  });

  it('shows a Mutation on its own outside Boss Waves', () => {
    const notice = runNotice(runWith(4, 1, { mutation: mutationAt(4) }), noAdaptations);
    expect(notice?.kind).toBe('mutation');
    expect(notice?.title).toBe('Pathogens mutated');
  });

  it('announces a Boss Wave with the boss’s traits, and the Mutation of the same Wave under it', () => {
    const notice = runNotice(runWith(10, 1, { mutation: mutationAt(10), bossWave: 10 }), noAdaptations);
    expect(notice).toMatchObject({
      kind: 'bossWave',
      title: 'Boss Wave: Schistosoma',
      detail: 'Regenerates · Opsonization stops the regeneration · Cannot be engulfed',
    });
    expect(notice?.kind === 'bossWave' && notice.mutation?.title).toBe('Pathogens mutated');
  });

  it('announces a Boss Wave without a Mutation line when none ran in that Wave', () => {
    const notice = runNotice(runWith(10, 1, { mutation: mutationAt(9), bossWave: 10 }), noAdaptations);
    expect(notice?.kind === 'bossWave' && notice.mutation).toBeNull();
  });

  it('reports a defeated boss with its Memory bonus after Run End, until a newer event', () => {
    const defeats = [defeatAt(10, waveStart(10) + 14)];
    const notice = runNotice(runWith(10, 16, { mutation: mutationAt(10), bossWave: 10, defeats }), noAdaptations);
    expect(notice).toMatchObject({ kind: 'bossDefeat', title: 'Boss Schistosoma defeated', detail: '+14 Memory after Run End' });
    // Defeated in a later Wave: still the latest event.
    expect(runNotice(runWith(11, 2, { mutation: mutationAt(10), bossWave: 10, defeats: [defeatAt(10, waveStart(11) + 1)] }), noAdaptations)?.kind).toBe(
      'bossDefeat',
    );
    // The next Wave’s Mutation is newer.
    expect(runNotice(runWith(11, 1, { mutation: mutationAt(11), bossWave: 10, defeats }), noAdaptations)?.kind).toBe('mutation');
  });

  it('keeps the id of an event the same over time, and gives each event its own id', () => {
    const ids = [
      runNotice(runWith(10, 1, { mutation: mutationAt(10), bossWave: 10 }), noAdaptations)?.id,
      runNotice(runWith(10, 5, { mutation: mutationAt(10), bossWave: 10 }), noAdaptations)?.id,
      runNotice(runWith(10, 16, { mutation: mutationAt(10), bossWave: 10, defeats: [defeatAt(10, waveStart(10) + 14)] }), noAdaptations)?.id,
      runNotice(runWith(11, 1, { mutation: mutationAt(11), bossWave: 10, defeats: [defeatAt(10, waveStart(10) + 14)] }), noAdaptations)?.id,
    ];
    expect(ids[0]).toBe(ids[1]);
    expect(new Set(ids).size).toBe(3);
  });

  it('reports a Vaccination with the Resistance it lowered, until a newer event', () => {
    const vaccination = vaccinationAt(4, waveStart(4) + 5);
    expect(runNotice(runWith(4, 6, { mutation: mutationAt(4), vaccination }), noAdaptations)).toMatchObject({
      kind: 'vaccination',
      title: 'Vaccination',
      detail: '−15% Chemical Resistance',
      damageType: 'chemical',
    });
    // The next Wave's Mutation is newer.
    expect(runNotice(runWith(5, 1, { mutation: mutationAt(5), vaccination }), noAdaptations)?.kind).toBe('mutation');
    // A boss defeated after it is newer too.
    const defeats = [defeatAt(10, waveStart(10) + 9)];
    expect(runNotice(runWith(10, 10, { bossWave: 10, vaccination: vaccinationAt(10, waveStart(10) + 8), defeats }), noAdaptations)?.kind).toBe(
      'bossDefeat',
    );
  });

  it('gives each Vaccination its own id', () => {
    const first = runNotice(runWith(4, 6, { vaccination: vaccinationAt(4, waveStart(4) + 5) }), noAdaptations)?.id;
    const second = runNotice(runWith(8, 6, { vaccination: vaccinationAt(8, waveStart(8) + 5) }), noAdaptations)?.id;
    expect(first).not.toBe(second);
  });

  it('is translated', () => {
    setLanguage('cs');
    expect(runNotice(runWith(10, 1, { bossWave: 10 }), noAdaptations)).toMatchObject({
      title: 'Vlna s bossem: Schistosoma',
      detail: 'Regeneruje se · Opsonizace regeneraci zastaví · Nelze pohltit',
    });
    expect(runNotice(runWith(10, 16, { bossWave: 10, defeats: [defeatAt(10, waveStart(10) + 14)] }), noAdaptations)).toMatchObject({
      title: 'Boss Schistosoma byl poražen',
      detail: '+14 paměti po konci runu',
    });
    expect(runNotice(runWith(4, 6, { vaccination: vaccinationAt(4, waveStart(4) + 5) }), noAdaptations)).toMatchObject({
      title: 'Očkování',
      detail: '−15 % rezistence vůči chemickému poškození',
    });
  });
});

describe('bossesDefeatedStat', () => {
  it('is hidden until the Run reached a Boss Wave', () => {
    expect(bossesDefeatedStat(config, { waveReached: 9, bossDefeats: [] })).toBeNull();
    expect(bossesDefeatedStat(config, { waveReached: 10, bossDefeats: [] })).toBe('0');
    expect(bossesDefeatedStat(config, { waveReached: 21, bossDefeats: [defeatAt(10, 240), defeatAt(20, 500)] })).toBe('2');
  });
});
