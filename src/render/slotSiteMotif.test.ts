import { describe, expect, it } from 'vitest';
import { SLOT_SITE_MOTIF_REACH, slotSiteMotif } from './slotSiteMotif';

/** The Slots of an 8-Slot ring of radius 90, as the sim lays them out. */
const ring = Array.from({ length: 8 }, (_, index) => {
  const angle = -Math.PI / 2 + (index * Math.PI) / 4;
  return { index, x: Math.cos(angle) * 90, y: Math.sin(angle) * 90 };
});
const north = ring[0]!;
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('slotSiteMotif', () => {
  it('draws a Blood Vessel as a bent tube passing behind the Slot, pointing away from the Lymph Node', () => {
    const motif = slotSiteMotif(north, 'bloodVessel');
    if (motif.shape !== 'tube') throw new Error('expected a tube');
    expect(motif.centreline.some((point) => distance(point, north) < 1)).toBe(true);
    const first = motif.centreline[0]!;
    const last = motif.centreline.at(-1)!;
    // North Slot: the tube runs roughly along y (towards and away from the Lymph Node at the origin).
    expect(Math.abs(last.y - first.y)).toBeGreaterThan(Math.abs(last.x - first.x));
    // Bent: the ends do not lie on one line through the Slot.
    expect(Math.abs(first.x - north.x) + Math.abs(last.x - north.x)).toBeGreaterThan(4);
    expect(motif.valves).toEqual([]);
  });

  it('draws a Lymph Duct as the same tube with small valves along it', () => {
    const vessel = slotSiteMotif(north, 'bloodVessel');
    const duct = slotSiteMotif(north, 'lymphDuct');
    if (duct.shape !== 'tube' || vessel.shape !== 'tube') throw new Error('expected tubes');
    expect(duct.centreline).toEqual(vessel.centreline);
    expect(duct.valves.length).toBeGreaterThanOrEqual(2);
  });

  it('draws a Lymphoid Follicle as a ring of small dots around the Slot', () => {
    const motif = slotSiteMotif(north, 'lymphoidFollicle');
    if (motif.shape !== 'dots') throw new Error('expected dots');
    expect(motif.dots.length).toBeGreaterThanOrEqual(8);
    for (const dot of motif.dots) {
      expect(distance(dot, north)).toBeGreaterThan(14);
      expect(dot.radius).toBeLessThan(4);
    }
  });

  it('stays within its reach, clear of the neighbouring Slots', () => {
    expect(SLOT_SITE_MOTIF_REACH * 2).toBeLessThan(distance(ring[0]!, ring[1]!));
    for (const slot of ring) {
      for (const site of ['bloodVessel', 'lymphDuct', 'lymphoidFollicle'] as const) {
        const motif = slotSiteMotif(slot, site);
        const points = motif.shape === 'tube' ? motif.centreline : motif.dots;
        for (const point of points) expect(distance(point, slot)).toBeLessThanOrEqual(SLOT_SITE_MOTIF_REACH);
      }
    }
  });
});
