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
      ['streptococcus', 'Streptococcus', 'Average speed and health. Bacteria in chains. Any damage works against it.'],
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
    expect(candida!.description).toBe('Tank: slow with lots of health. Breaks into 3 spores when destroyed. Opsonization helps wear it down.');
    expect(pathogenLegend(runAt(8))[1]!.description).toBe('Small and fast, little health. Comes in a cluster, so area damage helps.');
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

  it('puts the boss of a Boss Wave first, marked as boss, highlighted as new only the first time in the Run', () => {
    const rows = (wave: number) => pathogenLegend(runAt(wave, 1));
    expect(rows(10)[0]).toMatchObject({ pathogenTypeId: 'schistosoma', isBoss: true, isNew: true });
    expect(rows(10).slice(1).every((row) => !row.isBoss)).toBe(true);
    expect(rows(20)[0]).toMatchObject({ pathogenTypeId: 'schistosoma', isBoss: true, isNew: false });
  });

  it('keeps a boss still alive after its Boss Wave in the legend', () => {
    const run = runAt(11, 1);
    const boss = { ...createRun(config, 1).pathogens[0], id: 999, pathogenTypeId: 'schistosoma', hp: 100, maxHp: 600 };
    Object.assign(run, { pathogens: [boss] });
    expect(pathogenLegend(run)[0]).toMatchObject({ pathogenTypeId: 'schistosoma', isBoss: true });
    expect(pathogenLegend(runAt(11, 1)).some((row) => row.isBoss)).toBe(false);
  });

  it('is translated', () => {
    setLanguage('cs');
    expect(pathogenLegend(runAt(8)).map(({ name, description }) => [name, description])).toEqual([
      ['Candida', 'Tank: pomalá a odolná. Po zničení se rozpadne na 3 spory. Opsonizace ji pomůže udolat.'],
      ['Spora Candidy', 'Malá a rychlá, má málo zdraví. Přichází ve shluku, pomůže plošné poškození.'],
      ['Streptokok', 'Průměrná rychlost i zdraví. Bakterie v řetízcích. Zabere na něj jakékoli poškození.'],
    ]);
  });
});
