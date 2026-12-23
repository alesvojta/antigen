import { describe, expect, it } from 'vitest';
import {
  APOPTOSIS_BOIL_SECONDS,
  APOPTOSIS_LOOP_SECONDS,
  APOPTOSIS_SECONDS,
  APOPTOTIC_BODY_COUNT,
  BLEB_COUNT,
  apoptosisBleb,
  apoptosisCell,
  apoptosisLoop,
  apoptoticBody,
  createApoptosisTracker,
  type SeenImmuneCell,
} from './apoptosis';

const blebs = (age: number) => Array.from({ length: BLEB_COUNT }, (_, i) => apoptosisBleb(3, i, age));
const bodies = (age: number) => Array.from({ length: APOPTOTIC_BODY_COUNT }, (_, i) => apoptoticBody(3, i, age));

describe('an Immune Cell dying by Apoptosis', () => {
  it('starts whole, without blebs or apoptotic bodies', () => {
    for (const age of [-1, 0]) {
      expect(apoptosisCell(age)).toEqual({ scale: 1, alpha: 1 });
      expect(blebs(age).every((bleb) => bleb.radius === 0)).toBe(true);
      expect(bodies(age).every((body) => body.alpha === 0)).toBe(true);
    }
  });

  it('boils: blebs swell along the membrane while the still whole cell shrinks', () => {
    const middle = APOPTOSIS_BOIL_SECONDS * 0.7;
    expect(apoptosisCell(middle).alpha).toBe(1);
    expect(apoptosisCell(middle).scale).toBeLessThan(1);
    expect(apoptosisCell(APOPTOSIS_BOIL_SECONDS).scale).toBeLessThan(apoptosisCell(middle).scale);
    expect(blebs(middle).filter((bleb) => bleb.radius > 0.05).length).toBeGreaterThan(BLEB_COUNT / 2);
    for (const bleb of blebs(middle)) expect(Math.hypot(bleb.x, bleb.y)).toBeCloseTo(apoptosisCell(middle).scale);
  });

  it('falls apart into bodies that drift outwards and are gone at the end', () => {
    const early = bodies(APOPTOSIS_BOIL_SECONDS + 0.3);
    const late = bodies(APOPTOSIS_SECONDS - 0.2);
    expect(apoptosisCell(APOPTOSIS_BOIL_SECONDS + 0.3).alpha).toBe(0);
    early.forEach((body, i) => {
      expect(body.alpha).toBeCloseTo(1);
      expect(Math.hypot(late[i]!.x, late[i]!.y)).toBeGreaterThan(Math.hypot(body.x, body.y));
      expect(late[i]!.alpha).toBeLessThan(body.alpha);
    });
    for (const body of bodies(APOPTOSIS_SECONDS)) expect(body.alpha).toBe(0);
  });

  it('loops in the Immunopedia: whole, dying, empty, and whole again', () => {
    expect(apoptosisLoop(1)).toMatchObject({ alpha: 1 });
    expect(apoptosisLoop(1).age).toBeLessThan(0);
    expect(apoptosisLoop(APOPTOSIS_LOOP_SECONDS - 0.1).age).toBeGreaterThan(APOPTOSIS_SECONDS);
    expect(apoptosisLoop(APOPTOSIS_LOOP_SECONDS).alpha).toBe(0);
    expect(apoptosisLoop(APOPTOSIS_LOOP_SECONDS + 1).age).toBeCloseTo(apoptosisLoop(1).age);
  });
});

describe('createApoptosisTracker', () => {
  const cell = (id: number, slotIndex = 0): SeenImmuneCell => ({ id, slotIndex, kind: 'macrophage', x: 5, y: 6, level: 2 });

  it('plays the Apoptosis of an Immune Cell that vanished, as last seen, until it is over', () => {
    const run = {};
    const tracker = createApoptosisTracker();
    expect(tracker.update(run, [cell(1), cell(2, 1)], 10)).toEqual([]);
    expect(tracker.update(run, [cell(2, 1)], 10.5)).toEqual([{ ...cell(1), age: 0 }]);
    expect(tracker.update(run, [cell(2, 1)], 11)).toEqual([{ ...cell(1), age: 0.5 }]);
    expect(tracker.update(run, [cell(2, 1)], 10.5 + APOPTOSIS_SECONDS)).toEqual([]);
  });

  it('falls apart at once when a new Immune Cell takes the Slot', () => {
    const run = {};
    const tracker = createApoptosisTracker();
    tracker.update(run, [cell(1)], 0);
    tracker.update(run, [], 0.25);
    expect(tracker.update(run, [cell(2)], 0.5)[0]!.age).toBe(APOPTOSIS_BOIL_SECONDS);
    expect(tracker.update(run, [cell(2)], 0.75)[0]!.age).toBe(APOPTOSIS_BOIL_SECONDS + 0.25);
  });

  it('forgets everything when a new Run starts', () => {
    const tracker = createApoptosisTracker();
    const first = {};
    tracker.update(first, [cell(1), cell(2, 1)], 0);
    tracker.update(first, [cell(2, 1)], 0.1);
    expect(tracker.update({}, [], 0.2)).toEqual([]);
  });
});
