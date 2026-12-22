import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { config as realConfig } from '../data/config';
import { setLanguage } from '../i18n';
import { castAbility, createRun, noAdaptations, type Run } from '../sim';
import { pinAbilities } from '../test/pinnedAbilities';
import { abilityBar, abilityForKey } from './abilityBarView';

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

const config = pinAbilities(realConfig);
const allAbilities = { ...noAdaptations, fever: 1, inflammation: 1, vaccination: 1 };

const runWith = (adaptations = allAbilities): Run => createRun(config, 1, adaptations);
const setResistance = (run: Run, resistance: Partial<Run['resistance']>) =>
  Object.assign(run, { resistance: { ...run.resistance, ...resistance } });
const setAbility = (run: Run, abilityId: string, state: { cooldownSecondsLeft: number; effectSecondsLeft: number }) =>
  Object.assign(run.abilities.find((a) => a.abilityId === abilityId)!, state);

describe('abilityBar', () => {
  it('is hidden until an Ability is unlocked', () => {
    expect(abilityBar(runWith(noAdaptations))).toBeNull();
  });

  it('is hidden after Run End', () => {
    const run = runWith();
    Object.assign(run, { runEnd: { waveReached: 3 } });
    expect(abilityBar(run)).toBeNull();
  });

  it('shows only unlocked Abilities, keeping each one’s fixed key', () => {
    const bar = abilityBar(runWith({ ...noAdaptations, inflammation: 1 }));
    expect(bar?.map((b) => [b.abilityId, b.key, b.name])).toEqual([['inflammation', '2', 'Inflammation']]);
  });

  it('starts every Ability ready, in Fever, Inflammation, Vaccination order', () => {
    const run = setResistance(runWith(), { chemical: 0.2 });
    const bar = abilityBar(run)!;
    expect(bar.map((b) => [b.abilityId, b.key, b.status])).toEqual([
      ['fever', '1', 'ready'],
      ['inflammation', '2', 'ready'],
      ['vaccination', '3', 'ready'],
    ]);
    expect(bar.every((b) => b.secondsLeft === null && b.progress === 0)).toBe(true);
  });

  it('describes each effect with its numbers, and says it is ready and its key', () => {
    const run = setResistance(runWith(), { chemical: 0.2 });
    const [fever, inflammation, vaccination] = abilityBar(run)!;
    expect(fever!.label).toBe('Fever (key 1): all Pathogens move 40% slower for 8 s. Cooldown 60 s. Ready.');
    expect(inflammation!.label).toBe('Inflammation (key 2): all damage to Pathogens is 50% higher for 10 s. Cooldown 75 s. Ready.');
    expect(vaccination!.label).toBe('Vaccination (key 3): lowers Chemical Resistance by 12% now. Cooldown 100 s. Ready.');
  });

  it('previews the smaller drop when the highest Resistance is below the full drop', () => {
    const run = setResistance(runWith(), { phagocytosis: 0.05 });
    expect(abilityBar(run)![2]!.label).toContain('lowers Phagocytosis Resistance by 5% now');
  });

  it('cannot use Vaccination while every Resistance is 0, and says why', () => {
    const vaccination = abilityBar(runWith())![2]!;
    expect(vaccination.status).toBe('unavailable');
    expect(vaccination.label).toBe(
      'Vaccination (key 3): lowers the highest Resistance by 12%. Cooldown 100 s. Not yet: Pathogens have no Resistance to lower.',
    );
  });

  it('shows the effect running with its seconds left, rounded up', () => {
    const run = runWith();
    castAbility(run, 'fever');
    setAbility(run, 'fever', { cooldownSecondsLeft: 55.2, effectSecondsLeft: 2.2 });
    const fever = abilityBar(run)![0]!;
    expect(fever.status).toBe('active');
    expect(fever.secondsLeft).toBe('3');
    // The effect's share left: 2.2 of 8 s.
    expect(fever.progress).toBeCloseTo(2.2 / 8);
    expect(fever.label).toMatch(/Active: 3 s left\.$/);
  });

  it('shows the Cooldown after the effect, with its seconds left and the share still to charge', () => {
    const run = runWith();
    setAbility(run, 'inflammation', { cooldownSecondsLeft: 30.01, effectSecondsLeft: 0 });
    const inflammation = abilityBar(run)![1]!;
    expect(inflammation.status).toBe('coolingDown');
    expect(inflammation.secondsLeft).toBe('31');
    expect(inflammation.progress).toBeCloseTo(30.01 / 75);
    expect(inflammation.label).toMatch(/Cooldown: 31 s left\.$/);
  });

  it('shows Vaccination’s Cooldown even while there is no Resistance', () => {
    const run = runWith();
    setAbility(run, 'vaccination', { cooldownSecondsLeft: 10, effectSecondsLeft: 0 });
    expect(abilityBar(run)![2]!.status).toBe('coolingDown');
  });

  it('speaks Czech', () => {
    setLanguage('cs');
    const run = setResistance(runWith(), { chemical: 0.2 });
    setAbility(run, 'fever', { cooldownSecondsLeft: 20, effectSecondsLeft: 0 });
    const [fever, , vaccination] = abilityBar(run)!;
    expect(fever!.name).toBe('Horečka');
    expect(fever!.label).toBe('Horečka (klávesa 1): všechny patogeny jsou na 8 s o 40 % pomalejší. Nabíjení 60 s. Nabíjí se: ještě 20 s.');
    expect(vaccination!.label).toBe('Očkování (klávesa 3): hned sníží rezistenci vůči chemickému poškození o 12 %. Nabíjení 100 s. Připraveno.');
  });
});

describe('abilityForKey', () => {
  const press = (code: string, extra: Partial<Parameters<typeof abilityForKey>[0]> = {}) =>
    abilityForKey({ code, ctrlKey: false, altKey: false, metaKey: false, shiftKey: false, typing: false, ...extra });

  it('maps keys 1, 2, 3 (top row or numpad, whatever the layout types) to Fever, Inflammation, Vaccination', () => {
    expect([press('Digit1'), press('Digit2'), press('Digit3')]).toEqual(['fever', 'inflammation', 'vaccination']);
    expect(press('Numpad2')).toBe('inflammation');
  });

  it('ignores other keys, modified keys and typing into a field', () => {
    expect(press('Digit4')).toBeNull();
    expect(press('KeyA')).toBeNull();
    expect(press('Digit1', { ctrlKey: true })).toBeNull();
    expect(press('Digit1', { metaKey: true })).toBeNull();
    expect(press('Digit1', { altKey: true })).toBeNull();
    expect(press('Digit1', { shiftKey: true })).toBeNull();
    expect(press('Digit1', { typing: true })).toBeNull();
  });
});
