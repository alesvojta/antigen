import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { config } from '../data/config';
import { setLanguage } from '../i18n';
import { createRun } from '../sim';
import { pathogenLegend } from './pathogenLegendView';

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

/** A Run of the real config in the given Wave, `seconds` after the Wave started. */
const runAt = (wave: number, seconds = 0) => {
  const run = createRun(config, 1);
  // Moves only the clock, without simulating the Pathogens.
  Object.assign(run, { wave, elapsedSeconds: (wave - 1) * config.waves.durationSeconds + seconds });
  return run;
};

describe('pathogenLegend', () => {
  it('lists the current Wave’s Pathogen Types with a name and a short description', () => {
    expect(pathogenLegend(runAt(3)).map(({ pathogenTypeId, name, description }) => [pathogenTypeId, name, description])).toEqual([
      ['streptococcus', 'Streptococcus', 'Average speed and health. Bacteria in chains.'],
    ]);
  });

  it('puts the main type of a themed Wave first, with Candida Spores right after Candida', () => {
    expect(pathogenLegend(runAt(6)).map((row) => row.pathogenTypeId)).toEqual(['influenza', 'streptococcus']);
    expect(pathogenLegend(runAt(8)).map((row) => row.name)).toEqual(['Candida', 'Candida Spore', 'Streptococcus']);
  });

  it('takes the numbers in the descriptions from the config', () => {
    const [influenza] = pathogenLegend(runAt(6));
    const [candida] = pathogenLegend(runAt(8));
    expect(influenza!.description).toBe('Swarm: fast and weak, comes in groups of 5. Area damage helps.');
    expect(candida!.description).toBe('Tank: slow with lots of health. Breaks into 3 spores when destroyed.');
  });

  it('highlights a type as new during the first seconds of the Wave it first appears in', () => {
    const isNew = (wave: number, seconds: number) =>
      pathogenLegend(runAt(wave, seconds)).filter((row) => row.isNew).map((row) => row.pathogenTypeId);
    expect(isNew(1, 0)).toEqual([]);
    expect(isNew(6, 1)).toEqual(['influenza']);
    expect(isNew(6, 9)).toEqual([]);
    expect(isNew(8, 2)).toEqual(['candida', 'candidaSpore']);
    // Influenza again three Waves later: no longer new.
    expect(isNew(9, 0)).toEqual([]);
  });

  it('is translated', () => {
    setLanguage('cs');
    expect(pathogenLegend(runAt(8)).map(({ name, description }) => [name, description])).toEqual([
      ['Candida', 'Tank: pomalá a odolná. Po zničení se rozpadne na 3 spory.'],
      ['Spora Candidy', 'Malá a rychlá, má málo zdraví.'],
      ['Streptokok', 'Průměrná rychlost i zdraví. Bakterie v řetízcích.'],
    ]);
  });
});
