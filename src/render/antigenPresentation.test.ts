import { describe, expect, it } from 'vitest';
import { config as balanceConfig, type GameConfig, type ImmuneCellTypeId } from '../data/config';
import { pinAntigenPresentation } from '../test/pinnedAntigenPresentation';
import { withoutSlotSiteBonuses } from '../test/pinnedSlotSites';
import { createRun, differentiate, noAdaptations, placeImmuneCell, type Run } from '../sim';
import { dendrites, presentationLinkPoints, presentationLinks, type Dendrite } from './antigenPresentation';

const config: GameConfig = { ...pinAntigenPresentation(withoutSlotSiteBonuses(balanceConfig)), startingAtp: 10_000, differentiationLevel: 1 };
const allUnlocked = { ...noAdaptations, macrophage: 1, neutrophil: 1, bCell: 1, dendriticCell: 1, lymphVessel: 7 };
// Slots: 0 N, 1 S, 2 E, 3 W, 4 NE, 5 SW, 6 NW, 7 SE.
const runWith = (placements: Record<number, ImmuneCellTypeId>): Run => {
  const run = createRun(config, 1, allUnlocked);
  for (const [slotIndex, immuneCellTypeId] of Object.entries(placements)) {
    expect(placeImmuneCell(run, Number(slotIndex), immuneCellTypeId)).toEqual({ ok: true });
  }
  return run;
};

describe('presentationLinks', () => {
  it('links a Dendritic Cell to each fighting Immune Cell it boosts, not to empty Slots or Dendritic Cells', () => {
    const run = runWith({ 0: 'dendriticCell', 2: 'macrophage', 4: 'neutrophil', 6: 'dendriticCell', 1: 'bCell' });
    expect(presentationLinks(run)).toEqual([
      { fromSlotIndex: 0, toSlotIndex: 2 },
      { fromSlotIndex: 0, toSlotIndex: 4 },
      { fromSlotIndex: 6, toSlotIndex: 4 },
    ]);
  });

  it('only links the strongest Dendritic Cell where reaches overlap (they never stack)', () => {
    const run = runWith({ 0: 'dendriticCell', 4: 'macrophage', 2: 'dendriticCell' });
    differentiate(run, 2, 'conventionalDendriticCell');
    expect(presentationLinks(run)).toEqual([{ fromSlotIndex: 2, toSlotIndex: 4 }]);
  });

  it('shows nothing without a Dendritic Cell', () => {
    expect(presentationLinks(runWith({ 0: 'macrophage', 4: 'neutrophil' }))).toEqual([]);
  });
});

describe('dendrites', () => {
  const kinds = ['dendriticCell', 'conventionalDendriticCell', 'plasmacytoidDendriticCell'] as const;
  const tipDistance = (dendrite: Dendrite) => Math.max(...dendrite.points.map(([x, y]) => Math.hypot(x, y)));
  const reach = (kind: (typeof kinds)[number], time = 0) =>
    Math.max(...dendrites(kind, 7, time, 10).map(tipDistance));
  const tips = (kind: (typeof kinds)[number]) => dendrites(kind, 7, 0, 10).filter((d) => d.depth > 0).length;

  it('grows 5–7 long thin dendrites from the body edge, each kind', () => {
    for (const kind of kinds) {
      const primary = dendrites(kind, 7, 0, 10).filter((d) => d.depth === 0);
      expect(primary.length).toBeGreaterThanOrEqual(5);
      expect(primary.length).toBeLessThanOrEqual(7);
      for (const dendrite of primary) {
        const [x, y] = dendrite.points[0]!;
        expect(Math.hypot(x, y)).toBeLessThanOrEqual(10);
        expect(tipDistance(dendrite)).toBeGreaterThan(14);
      }
    }
  });

  it('gives the Conventional Dendritic Cell longer, more branched dendrites, the Plasmacytoid shorter ones', () => {
    expect(reach('conventionalDendriticCell')).toBeGreaterThan(reach('dendriticCell') * 1.15);
    expect(reach('plasmacytoidDendriticCell')).toBeLessThan(reach('dendriticCell') * 0.8);
    expect(tips('conventionalDendriticCell')).toBeGreaterThan(tips('dendriticCell'));
    expect(tips('dendriticCell')).toBeGreaterThanOrEqual(tips('plasmacytoidDendriticCell'));
  });

  it('waves slowly: the shape moves over time but keeps its reach', () => {
    const now = dendrites('dendriticCell', 7, 0, 10);
    const later = dendrites('dendriticCell', 7, 2, 10);
    expect(later[0]!.points.at(-1)).not.toEqual(now[0]!.points.at(-1));
    expect(reach('dendriticCell', 2)).toBeCloseTo(reach('dendriticCell', 0), -1);
    // A tenth of a second barely moves a tip.
    const soon = dendrites('dendriticCell', 7, 0.1, 10);
    const [x0, y0] = now[0]!.points.at(-1)!;
    const [x1, y1] = soon[0]!.points.at(-1)!;
    expect(Math.hypot(x1 - x0, y1 - y0)).toBeLessThan(1);
  });
});

describe('presentationLinkPoints', () => {
  const from = { x: 0, y: -90 };
  const to = { x: 90, y: 0 };
  const distance = Math.hypot(90, 90);

  it('runs from the Dendritic Cell\'s body edge to just short of the boosted Immune Cell', () => {
    const points = presentationLinkPoints(from, to, { seed: 3, time: 0, startGap: 10, endGap: 20 });
    const [sx, sy] = points[0]!;
    const [ex, ey] = points.at(-1)!;
    expect(Math.hypot(sx - from.x, sy - from.y)).toBeCloseTo(10, 5);
    expect(Math.hypot(ex - to.x, ey - to.y)).toBeCloseTo(20, 5);
  });

  it('is gently wavy, like a stretched dendrite, and sways over time', () => {
    const offsetFromChord = ([x, y]: readonly [number, number]) => Math.abs((x - from.x) * 90 - (y - from.y) * 90) / distance;
    const now = presentationLinkPoints(from, to, { seed: 3, time: 0, startGap: 10, endGap: 20 });
    const later = presentationLinkPoints(from, to, { seed: 3, time: 3, startGap: 10, endGap: 20 });
    const largest = Math.max(...now.map(offsetFromChord));
    expect(largest).toBeGreaterThan(0.5);
    expect(largest).toBeLessThan(6);
    expect(later).not.toEqual(now);
  });
});
