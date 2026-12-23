import { describe, expect, it, vi } from 'vitest';
import { config as balanceConfig, type GameConfig } from '../data/config';
import { createRun, memoryPayout, newMetaProgress, noAdaptations, type MetaProgress } from '../sim';
import { pinSlotSites, withoutSlotSiteBonuses } from '../test/pinnedSlotSites';
import { GameController, MAX_FRAME_SECONDS, type FrameScheduler } from './controller';
import type { ImmunopediaProgress } from './immunopedia';
import type { NudgeId } from './nudges';

// Without Slot Site bonuses, so range previews do not depend on the random Slot Site layout;
// the Slot Site tests pin their own numbers.
const config = withoutSlotSiteBonuses(balanceConfig);

const manualScheduler = (): FrameScheduler & { fire(timeMs: number): void } => {
  let pending: ((timeMs: number) => void) | null = null;
  return {
    request: (callback) => {
      pending = callback;
      return 1;
    },
    cancel: () => {
      pending = null;
    },
    fire: (timeMs) => pending?.(timeMs),
  };
};

const accelerated: MetaProgress = { ...newMetaProgress(), adaptations: { ...noAdaptations, acceleration: 1 } };

const createController = (
  options: {
    progress?: MetaProgress;
    onProgressChange?: (progress: MetaProgress) => void;
    config?: GameConfig;
    immunopedia?: ImmunopediaProgress;
    onImmunopediaChange?: (immunopedia: ImmunopediaProgress) => void;
    nudgesDone?: readonly NudgeId[];
    onNudgesDoneChange?: (nudgesDone: readonly NudgeId[]) => void;
  } = {},
) => {
  let seed = 1;
  return new GameController({ config, ...options, nextSeed: () => seed++, scheduler: manualScheduler() });
};

/** A Lymph Node that never attacks and Collapses at the first contact. */
const fragileConfig: GameConfig = {
  ...config,
  lymphNode: { ...config.lymphNode, range: 0, maxHp: 0.01, regenerationPerSecond: 0 },
};

describe('GameController', () => {
  it('advances the Run by real time scaled by speed', () => {
    const controller = createController({ progress: accelerated });
    controller.tick(0.1);
    expect(controller.run.elapsedSeconds).toBeCloseTo(0.1, 5);
    controller.setSpeed(2);
    controller.tick(0.1);
    expect(controller.run.elapsedSeconds).toBeCloseTo(0.3, 5);
  });

  it('does not advance while paused', () => {
    const controller = createController();
    controller.togglePause();
    controller.tick(0.2);
    expect(controller.run.elapsedSeconds).toBe(0);
    controller.togglePause();
    controller.tick(0.2);
    expect(controller.run.elapsedSeconds).toBeCloseTo(0.2, 5);
  });

  it('clamps long frames so a backgrounded tab does not fast-forward', () => {
    const controller = createController();
    controller.tick(30);
    expect(controller.run.elapsedSeconds).toBeCloseTo(MAX_FRAME_SECONDS, 5);
  });

  it('notifies UI listeners throttled, not every frame', () => {
    const controller = createController();
    const listener = vi.fn();
    controller.subscribe(listener);
    for (let frame = 0; frame < 60; frame++) controller.tick(1 / 60);
    expect(listener.mock.calls.length).toBeGreaterThanOrEqual(9);
    expect(listener.mock.calls.length).toBeLessThanOrEqual(11);
  });

  it('notifies frame listeners every frame', () => {
    const controller = createController();
    const frame = vi.fn();
    controller.onFrame(frame);
    controller.tick(1 / 60);
    controller.tick(1 / 60);
    expect(frame).toHaveBeenCalledTimes(2);
  });

  it('notifies immediately on actions and Run End', () => {
    const controller = createController({ progress: accelerated });
    const listener = vi.fn();
    controller.subscribe(listener);
    controller.setSpeed(2);
    controller.contract();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(controller.run.runEnd?.reason).toBe('contraction');
  });

  it('starts a fresh Run with a new seed', () => {
    const controller = createController();
    const first = controller.run;
    controller.togglePause();
    controller.contract();
    controller.newRun();
    expect(controller.run).not.toBe(first);
    expect(controller.run.seed).not.toBe(first.seed);
    expect(controller.run.runEnd).toBeNull();
    expect(controller.paused).toBe(false);
  });

  it('drives ticks from the frame scheduler', () => {
    const scheduler = manualScheduler();
    const controller = new GameController({ config, nextSeed: () => 1, scheduler });
    controller.start();
    scheduler.fire(1000);
    scheduler.fire(1100);
    expect(controller.run.elapsedSeconds).toBeCloseTo(0.1, 5);
    controller.stop();
    scheduler.fire(1200);
    expect(controller.run.elapsedSeconds).toBeCloseTo(0.1, 5);
  });

  describe('meta progression', () => {
    it('refuses 2× speed until Acceleration is bought', () => {
      const controller = createController();
      expect(controller.maxSpeed).toBe(1);
      expect(controller.setSpeed(2)).toBe(false);
      expect(controller.speed).toBe(1);

      const accelerating = createController({ progress: accelerated });
      expect(accelerating.maxSpeed).toBe(2);
      expect(accelerating.setSpeed(2)).toBe(true);
      expect(accelerating.speed).toBe(2);
    });

    it('pays out Memory and records the Best Wave once at Run End, and saves', () => {
      const saved: MetaProgress[] = [];
      const controller = createController({ progress: { ...newMetaProgress(), memory: 5 }, onProgressChange: (p) => saved.push(p) });
      for (let i = 0; i < 4 * 40; i++) controller.tick(0.25); // 40 s: Wave 2
      controller.contract();
      controller.contract();
      controller.tick(0.25);

      const payout = memoryPayout(config, 2, noAdaptations);
      const perMinute = expect.closeTo(payout / ((2 * 25) / 60), 9); // 2 Waves × 25 s
      expect(controller.runEndRecord).toEqual({
        progress: { memory: 5 + payout, adaptations: noAdaptations, bestWave: 2, runsCompleted: 1, bossesDefeated: 0, bestMemoryPerMinute: perMinute },
        memoryPayout: payout,
        isNewBestWave: true,
      });
      expect(controller.progress).toEqual({ memory: 5 + payout, adaptations: noAdaptations, bestWave: 2, runsCompleted: 1, bossesDefeated: 0, bestMemoryPerMinute: perMinute });
      expect(saved).toEqual([controller.progress]);
    });

    it('also records a Collapse detected during a frame', () => {
      const saved: MetaProgress[] = [];
      const controller = createController({ config: fragileConfig, onProgressChange: (p) => saved.push(p) });
      const listener = vi.fn();
      controller.subscribe(listener);
      for (let i = 0; i < 40 && !controller.run.runEnd; i++) controller.tick(0.25);

      expect(controller.run.runEnd?.reason).toBe('collapse');
      expect(controller.runEndRecord?.memoryPayout).toBe(memoryPayout(fragileConfig, 1, noAdaptations));
      expect(controller.progress.bestWave).toBe(1);
      expect(saved).toHaveLength(1);
      expect(listener).toHaveBeenCalled();
    });

    it('buys Adaptations with Memory, saves, and applies them to the next Run', () => {
      const saved: MetaProgress[] = [];
      const controller = createController({ progress: { ...newMetaProgress(), bestWave: 1, memory: 1000 }, onProgressChange: (p) => saved.push(p) });
      const listener = vi.fn();
      controller.subscribe(listener);

      expect(controller.purchaseAdaptation('resilience')).toEqual({ ok: true });
      expect(controller.progress.adaptations.resilience).toBe(1);
      expect(controller.progress.memory).toBe(1000 - config.adaptations.resilience.baseCost);
      expect(saved).toEqual([controller.progress]);
      expect(listener).toHaveBeenCalledTimes(1);

      controller.contract();
      controller.newRun();
      expect(controller.runEndRecord).toBeNull();
      expect(controller.run.lymphNode.maxHp).toBeGreaterThan(config.lymphNode.maxHp);
      expect(controller.run.lymphNode).toEqual(createRun(config, 1, controller.progress.adaptations).lymphNode);
    });

    describe('the next Run waiting behind the Memory Tree', () => {
      const rich: MetaProgress = { ...newMetaProgress(), bestWave: 1, runsCompleted: 1, memory: 1000 };

      it('is a fresh, paused Run once the Memory Tree opens after a Run End', () => {
        const controller = createController({ progress: rich });
        controller.tick(0.25);
        controller.contract();
        controller.prepareNextRun();
        expect(controller.run.runEnd).toBeNull();
        expect(controller.run.elapsedSeconds).toBe(0);
        expect(controller.runEndRecord).toBeNull();
        expect(controller.paused).toBe(true);
      });

      it('is reported as waiting from the Memory Tree opening until New Run', () => {
        const controller = createController({ progress: rich });
        expect(controller.nextRunWaiting).toBe(false);
        controller.prepareNextRun();
        expect(controller.nextRunWaiting).toBe(true);
        controller.newRun();
        expect(controller.nextRunWaiting).toBe(false);
      });

      it('shows a bought Adaptation at once, with the same seed', () => {
        const controller = createController({ progress: rich });
        controller.prepareNextRun();
        const seed = controller.run.seed;
        const listener = vi.fn();
        controller.subscribe(listener);
        controller.purchaseAdaptation('resilience');
        expect(controller.run.seed).toBe(seed);
        expect(controller.run.lymphNode).toEqual(createRun(config, seed, controller.progress.adaptations).lymphNode);
        expect(controller.run.lymphNode.maxHp).toBeGreaterThan(config.lymphNode.maxHp);
        expect(listener).toHaveBeenCalledTimes(1);
      });

      it('shows a bought Slot at once', () => {
        const controller = createController({ progress: { ...rich, adaptations: { ...noAdaptations, macrophage: 1 } } });
        controller.prepareNextRun();
        const before = controller.run.slots.filter((slot) => slot.unlocked).length;
        controller.purchaseAdaptation('lymphVessel');
        expect(controller.run.slots.filter((slot) => slot.unlocked).length).toBe(before + 1);
      });

      it('starts as the new Run, unpaused', () => {
        const controller = createController({ progress: rich });
        controller.prepareNextRun();
        controller.purchaseAdaptation('resilience');
        const waiting = controller.run;
        controller.newRun();
        expect(controller.run).toBe(waiting);
        expect(controller.paused).toBe(false);
        // Started: Adaptations bought later apply from the Run after.
        controller.tick(0.25);
        controller.purchaseAdaptation('strongerLymphNode');
        expect(controller.run).toBe(waiting);
      });

      it('leaves a Run in progress alone when an Adaptation is bought', () => {
        const controller = createController({ progress: rich });
        const playing = controller.run;
        controller.purchaseAdaptation('resilience');
        expect(controller.run).toBe(playing);
        expect(controller.run.lymphNode.maxHp).toBe(config.lymphNode.maxHp);
      });
    });

    it('fails an Adaptation purchase cleanly without enough Memory', () => {
      const saved: MetaProgress[] = [];
      const afterFirstRun: MetaProgress = { ...newMetaProgress(), bestWave: 1 };
      const controller = createController({ progress: afterFirstRun, onProgressChange: (p) => saved.push(p) });
      expect(controller.purchaseAdaptation('resilience')).toEqual({ ok: false, reason: 'insufficientMemory' });
      expect(controller.progress).toEqual(afterFirstRun);
      expect(saved).toEqual([]);
    });
  });

  describe('Offline Gain', () => {
    // 10 % of 12 Memory per minute: 1.2 Memory per minute away, at most 8 h.
    const awayConfig: GameConfig = { ...config, offlineGain: { fraction: 0.1, maxAwayHours: 8, minAwaySeconds: 60 } };
    const played: MetaProgress = { ...newMetaProgress(), memory: 10, bestMemoryPerMinute: 12 };

    it('adds the Memory earned while away, saves it and shows it until dismissed', () => {
      const saved: MetaProgress[] = [];
      const controller = createController({ config: awayConfig, progress: played, onProgressChange: (p) => saved.push(p) });
      const listener = vi.fn();
      controller.subscribe(listener);

      controller.applyOfflineGain(100 * 60); // 120 Memory
      expect(controller.progress.memory).toBe(130);
      expect(saved).toEqual([controller.progress]);
      expect(controller.offlineGain).toEqual({ awaySeconds: 6000, memory: 120, countedSeconds: 6000, capped: false });
      expect(listener).toHaveBeenCalledTimes(1);

      controller.dismissOfflineGain();
      expect(controller.offlineGain).toBeNull();
      expect(listener).toHaveBeenCalledTimes(2);
    });

    it('shows nothing and saves nothing for a short absence or before the first Run End', () => {
      const saved: MetaProgress[] = [];
      const listener = vi.fn();
      const controller = createController({ config: awayConfig, progress: played, onProgressChange: (p) => saved.push(p) });
      controller.subscribe(listener);
      controller.applyOfflineGain(30);
      const fresh = createController({ config: awayConfig, onProgressChange: (p) => saved.push(p) });
      fresh.applyOfflineGain(3600);

      expect(controller.offlineGain).toBeNull();
      expect(fresh.offlineGain).toBeNull();
      expect(saved).toEqual([]);
      expect(listener).not.toHaveBeenCalled();
    });

    it('pauses the Run in progress behind the card', () => {
      const controller = createController({ config: awayConfig, progress: played });
      controller.applyOfflineGain(30);
      expect(controller.paused).toBe(false);
      controller.applyOfflineGain(10 * 60);
      expect(controller.paused).toBe(true);
    });

    it('adds a second absence to the card still shown', () => {
      const controller = createController({ config: awayConfig, progress: played });
      controller.applyOfflineGain(10 * 60); // 12 Memory
      controller.applyOfflineGain(9 * 3600); // capped at 8 h: 576 Memory
      expect(controller.progress.memory).toBe(10 + 12 + 576);
      expect(controller.offlineGain).toEqual({ awaySeconds: 600 + 9 * 3600, memory: 588, countedSeconds: 600 + 8 * 3600, capped: true });
    });
  });

  describe('Abilities', () => {
    it('casts an unlocked Ability, also while paused, notifying the UI', () => {
      const progress: MetaProgress = { ...newMetaProgress(), adaptations: { ...noAdaptations, fever: 1 } };
      const controller = createController({ progress });
      controller.setPaused(true);
      const listener = vi.fn();
      controller.subscribe(listener);

      expect(controller.castAbility('fever')).toEqual({ ok: true });
      expect(controller.run.abilities[0]!.cooldownSecondsLeft).toBeGreaterThan(0);
      expect(listener).toHaveBeenCalledTimes(1);

      expect(controller.castAbility('fever')).toEqual({ ok: false, reason: 'coolingDown' });
      expect(controller.castAbility('inflammation')).toEqual({ ok: false, reason: 'locked' });
      expect(listener).toHaveBeenCalledTimes(1);
    });
  });

  describe('Immune Cells', () => {
    const macrophageUnlocked: MetaProgress = {
      ...newMetaProgress(),
      adaptations: { ...noAdaptations, macrophage: 1, lymphVessel: 1, atpReserve: 10 },
    };
    const richConfig: GameConfig = { ...config, adaptations: { ...config.adaptations, atpReserve: { ...config.adaptations.atpReserve, effectPerLevel: 100 } } };

    it('places an Immune Cell and buys its Levels, notifying the UI', () => {
      const controller = createController({ progress: macrophageUnlocked, config: richConfig });
      const listener = vi.fn();
      controller.subscribe(listener);

      expect(controller.placeImmuneCell(1, 'macrophage')).toEqual({ ok: true });
      expect(controller.run.slots[1]!.immuneCell?.immuneCellTypeId).toBe('macrophage');
      expect(controller.purchaseImmuneCellLevel(1)).toEqual({ ok: true });
      expect(controller.run.slots[1]!.immuneCell?.level).toBe(2);
      expect(listener).toHaveBeenCalledTimes(2);

      expect(controller.purchaseImmuneCellLevel(0)).toEqual({ ok: false, reason: 'emptySlot' });
      expect(listener).toHaveBeenCalledTimes(2);
    });

    it('triggers Apoptosis of an Immune Cell, freeing its Slot for ATP back, notifying the UI', () => {
      const controller = createController({ progress: macrophageUnlocked, config: richConfig });
      controller.placeImmuneCell(1, 'macrophage');
      const atpBefore = controller.run.atp;
      const listener = vi.fn();
      controller.subscribe(listener);

      expect(controller.triggerApoptosis(1)).toEqual({ ok: true });
      expect(controller.run.slots[1]!.immuneCell).toBeNull();
      expect(controller.run.atp).toBe(atpBefore + Math.floor(config.immuneCellTypes.macrophage.placementCost / 2));
      expect(listener).toHaveBeenCalledTimes(1);

      expect(controller.triggerApoptosis(1)).toEqual({ ok: false, reason: 'emptySlot' });
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it('differentiates an Immune Cell at the Differentiation Level, notifying the UI', () => {
      const controller = createController({ progress: macrophageUnlocked, config: richConfig });
      controller.placeImmuneCell(1, 'macrophage');
      const listener = vi.fn();
      controller.subscribe(listener);

      expect(controller.differentiate(1, 'm1Macrophage')).toEqual({ ok: false, reason: 'levelTooLow' });
      expect(listener).not.toHaveBeenCalled();

      while (controller.run.slots[1]!.immuneCell!.level < config.differentiationLevel) controller.purchaseImmuneCellLevel(1);
      listener.mockClear();
      expect(controller.differentiate(1, 'm2Macrophage')).toEqual({ ok: true });
      expect(controller.run.slots[1]!.immuneCell?.differentiatedTypeId).toBe('m2Macrophage');
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it('selects a Slot (for the panel and the range shown on the battlefield), only an unlocked one', () => {
      const controller = createController({ progress: macrophageUnlocked });
      const listener = vi.fn();
      controller.subscribe(listener);
      expect(controller.selectedSlotIndex).toBeNull();

      controller.selectSlot(1);
      expect(controller.selectedSlotIndex).toBe(1);
      expect(listener).toHaveBeenCalledTimes(1);

      controller.selectSlot(5); // locked
      expect(controller.selectedSlotIndex).toBe(1);
      controller.selectSlot(null);
      expect(controller.selectedSlotIndex).toBeNull();
    });

    it('tapping a Slot on the battlefield selects it and opens its Slot menu; tapping it again closes both', () => {
      const controller = createController({ progress: macrophageUnlocked });
      const listener = vi.fn();
      controller.subscribe(listener);
      expect(controller.slotMenuSlotIndex).toBeNull();

      controller.tapSlot(1);
      expect(controller.selectedSlotIndex).toBe(1);
      expect(controller.slotMenuSlotIndex).toBe(1);
      expect(listener).toHaveBeenCalledTimes(1);

      controller.tapSlot(0); // another Slot: the menu moves there
      expect(controller.selectedSlotIndex).toBe(0);
      expect(controller.slotMenuSlotIndex).toBe(0);

      controller.tapSlot(0);
      expect(controller.selectedSlotIndex).toBeNull();
      expect(controller.slotMenuSlotIndex).toBeNull();

      controller.tapSlot(5); // locked
      expect(controller.slotMenuSlotIndex).toBeNull();
    });

    it('closing the Slot menu keeps the selection; selecting another Slot in the panel closes it', () => {
      const controller = createController({ progress: macrophageUnlocked });
      controller.tapSlot(1);
      controller.closeSlotMenu();
      expect(controller.slotMenuSlotIndex).toBeNull();
      expect(controller.selectedSlotIndex).toBe(1);

      controller.tapSlot(1);
      controller.selectSlot(1); // same Slot: the menu stays
      expect(controller.slotMenuSlotIndex).toBe(1);
      controller.selectSlot(0);
      expect(controller.slotMenuSlotIndex).toBeNull();
    });

    it('tapping the battlefield outside any Slot clears the selection and closes the Slot menu', () => {
      const controller = createController({ progress: macrophageUnlocked });
      const listener = vi.fn();
      controller.subscribe(listener);

      controller.tapSlot(1);
      controller.tapBattlefield();
      expect(controller.selectedSlotIndex).toBeNull();
      expect(controller.slotMenuSlotIndex).toBeNull();
      expect(listener).toHaveBeenCalledTimes(2);

      controller.selectSlot(0); // selected in the panel, no menu open
      controller.tapBattlefield();
      expect(controller.selectedSlotIndex).toBeNull();

      listener.mockClear();
      controller.tapBattlefield(); // nothing selected: nothing changes
      expect(listener).not.toHaveBeenCalled();
    });

    it('a New Run starts with every Slot empty and nothing selected', () => {
      const controller = createController({ progress: macrophageUnlocked, config: richConfig });
      controller.placeImmuneCell(0, 'macrophage');
      controller.tapSlot(0);
      controller.contract();
      controller.newRun();
      expect(controller.run.slots.every((slot) => slot.immuneCell === null)).toBe(true);
      expect(controller.run.slots.filter((slot) => slot.unlocked)).toHaveLength(2);
      expect(controller.selectedSlotIndex).toBeNull();
      expect(controller.slotMenuSlotIndex).toBeNull();
    });

    describe('range preview', () => {
      const threeTypesUnlocked: MetaProgress = {
        ...newMetaProgress(),
        adaptations: { ...noAdaptations, macrophage: 1, lymphVessel: 1, neutrophil: 1, bCell: 1, atpReserve: 10 },
      };
      const { macrophage, neutrophil, bCell } = config.immuneCellTypes;

      it('shows the range of the Immune Cell Type hovered in the open Slot menu', () => {
        const controller = createController({ progress: threeTypesUnlocked });
        controller.tapSlot(1);
        controller.previewImmuneCellType('bCell');
        expect(controller.previewedImmuneCellTypeId).toBe('bCell');
        expect(controller.slotRangePreview(1)).toBe(bCell.range);
        controller.previewImmuneCellType('neutrophil');
        expect(controller.slotRangePreview(1)).toBe(neutrophil.range);
        controller.previewImmuneCellType(null);
        expect(controller.slotRangePreview(1)).toBe(0);
      });

      it('with several Immune Cell Types and none hovered, previews no range for an empty Slot', () => {
        const controller = createController({ progress: threeTypesUnlocked });
        expect(controller.slotRangePreview(1)).toBe(0);
        controller.tapSlot(1);
        expect(controller.slotRangePreview(1)).toBe(0);
      });

      it('with a single unlocked Immune Cell Type, previews its range by default', () => {
        const controller = createController({ progress: macrophageUnlocked });
        expect(controller.slotRangePreview(1)).toBe(macrophage.range);
      });

      it('an occupied Slot always shows the range of its Immune Cell', () => {
        const controller = createController({ progress: threeTypesUnlocked, config: richConfig });
        controller.placeImmuneCell(0, 'neutrophil');
        controller.tapSlot(0);
        controller.previewImmuneCellType('bCell');
        expect(controller.slotRangePreview(0)).toBe(controller.run.slots[0]!.immuneCell!.range);
      });

      it('applies only to the Slot whose menu is open, and ends when the menu closes or moves', () => {
        const controller = createController({ progress: threeTypesUnlocked });
        controller.previewImmuneCellType('bCell'); // no menu open: ignored
        expect(controller.previewedImmuneCellTypeId).toBeNull();

        controller.tapSlot(1);
        controller.previewImmuneCellType('bCell');
        expect(controller.slotRangePreview(0)).toBe(0);
        controller.tapSlot(0);
        expect(controller.previewedImmuneCellTypeId).toBeNull();

        controller.previewImmuneCellType('bCell');
        controller.closeSlotMenu();
        expect(controller.previewedImmuneCellTypeId).toBeNull();

        controller.tapSlot(1);
        controller.previewImmuneCellType('bCell');
        controller.tapBattlefield();
        expect(controller.previewedImmuneCellTypeId).toBeNull();

        controller.tapSlot(1);
        controller.previewImmuneCellType('bCell');
        controller.selectSlot(0);
        expect(controller.previewedImmuneCellTypeId).toBeNull();

        controller.tapSlot(1);
        controller.previewImmuneCellType('bCell');
        controller.contract();
        controller.newRun();
        expect(controller.previewedImmuneCellTypeId).toBeNull();
      });
    });

    it('previews the range an Immune Cell Type would have in this Slot, its Slot Site bonus included', () => {
      const sited = pinSlotSites(config);
      const controller = createController({ progress: macrophageUnlocked, config: sited });
      // Every layout has each Slot Site (the preview reads locked Slots too).
      const vessel = controller.run.slots.find((slot) => slot.slotSite === 'bloodVessel')!;
      const other = controller.run.slots.find((slot) => slot.slotSite !== 'bloodVessel')!;
      // Macrophage range 90, +20 % in a Blood Vessel.
      expect(controller.slotRangePreview(vessel.index)).toBeCloseTo(108);
      expect(controller.slotRangePreview(other.index)).toBe(90);
    });

    describe('hovered Slot', () => {
      it('tracks the Slot under the pointer, locked ones included, and notifies the UI on change', () => {
        const controller = createController({ progress: macrophageUnlocked });
        const listener = vi.fn();
        controller.subscribe(listener);
        const locked = controller.run.slots.find((slot) => !slot.unlocked)!;
        controller.hoverSlot(locked.index);
        expect(controller.hoveredSlotIndex).toBe(locked.index);
        controller.hoverSlot(locked.index);
        expect(listener).toHaveBeenCalledTimes(1);
        controller.hoverSlot(null);
        expect(controller.hoveredSlotIndex).toBeNull();
        expect(listener).toHaveBeenCalledTimes(2);
      });

      it('forgets the hovered Slot with a new Run', () => {
        const controller = createController({ progress: macrophageUnlocked });
        controller.hoverSlot(0);
        controller.contract();
        controller.newRun();
        expect(controller.hoveredSlotIndex).toBeNull();
      });
    });

    describe('Differentiation range preview', () => {
      const bCellUnlocked: MetaProgress = {
        ...newMetaProgress(),
        adaptations: { ...noAdaptations, macrophage: 1, lymphVessel: 1, neutrophil: 1, bCell: 1, atpReserve: 10 },
      };
      const bCellAtDifferentiationLevel = () => {
        const controller = createController({ progress: bCellUnlocked, config: richConfig });
        controller.placeImmuneCell(1, 'bCell');
        while (controller.run.slots[1]!.immuneCell!.level < config.differentiationLevel) controller.purchaseImmuneCellLevel(1);
        return controller;
      };

      it('shows the range a hovered Differentiated Type would have, only when it differs from now', () => {
        const controller = bCellAtDifferentiationLevel();
        expect(controller.differentiationRangePreview(1)).toBe(0);
        controller.previewDifferentiation(1, 'memoryBCell');
        expect(controller.differentiationRangePreview(1)).toBe(200);
        expect(controller.differentiationRangePreview(0)).toBe(0);
        controller.previewDifferentiation(1, 'plasmaCell'); // same range as the B Cell: nothing new to show
        expect(controller.differentiationRangePreview(1)).toBe(0);
        controller.previewDifferentiation(1, 'memoryBCell');
        controller.previewDifferentiation(null);
        expect(controller.differentiationRangePreview(1)).toBe(0);
      });

      it('ends with the choice, a closed or moved Slot menu, another selection and a new Run', () => {
        const controller = bCellAtDifferentiationLevel();
        controller.previewDifferentiation(1, 'memoryBCell');
        controller.differentiate(1, 'memoryBCell');
        expect(controller.differentiationRangePreview(1)).toBe(0);

        const menu = bCellAtDifferentiationLevel();
        menu.tapSlot(1);
        menu.previewDifferentiation(1, 'memoryBCell');
        menu.closeSlotMenu();
        expect(menu.differentiationRangePreview(1)).toBe(0);

        menu.tapSlot(1);
        menu.previewDifferentiation(1, 'memoryBCell');
        menu.tapSlot(0);
        expect(menu.differentiationRangePreview(1)).toBe(0);

        menu.selectSlot(1);
        menu.previewDifferentiation(1, 'memoryBCell');
        menu.selectSlot(null);
        expect(menu.differentiationRangePreview(1)).toBe(0);

        menu.previewDifferentiation(1, 'memoryBCell');
        menu.contract();
        menu.newRun();
        expect(menu.differentiationRangePreview(1)).toBe(0);
      });

      it('ignores a Differentiated Type the Immune Cell cannot become', () => {
        const controller = bCellAtDifferentiationLevel();
        controller.previewDifferentiation(1, 'm1Macrophage');
        expect(controller.differentiationRangePreview(1)).toBe(0);
        controller.previewDifferentiation(0, 'memoryBCell'); // empty Slot
        expect(controller.differentiationRangePreview(0)).toBe(0);
      });
    });

    describe('Antigen Presentation preview', () => {
      const dendriticCellUnlocked: MetaProgress = {
        ...newMetaProgress(),
        adaptations: { ...noAdaptations, macrophage: 1, lymphVessel: 7, neutrophil: 1, dendriticCell: 1, atpReserve: 10 },
      };
      // Slots: 0 N, 1 S, 2 E, 3 W, 4 NE, 5 SW, 6 NW, 7 SE; a reach of 130 covers the Slots 45° and 90° away.
      const withFighters = () => {
        const controller = createController({ progress: dendriticCellUnlocked, config: richConfig });
        controller.placeImmuneCell(2, 'macrophage'); // E: 90° from N
        controller.placeImmuneCell(4, 'neutrophil'); // NE: 45° from N
        controller.placeImmuneCell(1, 'macrophage'); // S: opposite N, out of reach
        return controller;
      };
      const reach = config.immuneCellTypes.dendriticCell.antigenPresentation.range;

      it('hovering the Dendritic Cell in an empty Slot\'s menu shows its reach and the Immune Cells it would boost', () => {
        const controller = withFighters();
        controller.placeImmuneCell(6, 'dendriticCell'); // NW: a Dendritic Cell nearby is not boosted
        controller.tapSlot(0);
        expect(controller.presentationRangePreview(0)).toBe(0);
        expect(controller.presentationPreviewSlotIndices()).toEqual([]);
        controller.previewImmuneCellType('dendriticCell');
        expect(controller.presentationRangePreview(0)).toBe(reach);
        expect(controller.presentationPreviewSlotIndices()).toEqual([2, 4]);
        // Its reach is not an attack range.
        expect(controller.slotRangePreview(0)).toBe(0);
        controller.previewImmuneCellType('macrophage');
        expect(controller.presentationRangePreview(0)).toBe(0);
        expect(controller.presentationPreviewSlotIndices()).toEqual([]);
      });

      it('the preview ends when the hover ends or the Slot menu closes', () => {
        const controller = withFighters();
        controller.tapSlot(0);
        controller.previewImmuneCellType('dendriticCell');
        controller.previewImmuneCellType(null);
        expect(controller.presentationPreviewSlotIndices()).toEqual([]);
        controller.previewImmuneCellType('dendriticCell');
        controller.closeSlotMenu();
        expect(controller.presentationRangePreview(0)).toBe(0);
        expect(controller.presentationPreviewSlotIndices()).toEqual([]);
      });

      it('a placed Dendritic Cell shows its reach instead of an attack range', () => {
        const controller = withFighters();
        controller.placeImmuneCell(0, 'dendriticCell');
        expect(controller.presentationRangePreview(0)).toBe(reach);
        expect(controller.slotRangePreview(0)).toBe(0);
        expect(controller.presentationRangePreview(2)).toBe(0);
        expect(controller.presentationPreviewSlotIndices()).toEqual([]);
      });
    });

    it('refuses buying Lymph Vessel before Macrophage', () => {
      const controller = createController({ progress: { ...newMetaProgress(), bestWave: 1, memory: 1000 } });
      expect(controller.purchaseAdaptation('lymphVessel')).toEqual({ ok: false, reason: 'requiresAdaptation' });
      expect(controller.purchaseAdaptation('macrophage')).toEqual({ ok: true });
      expect(controller.purchaseAdaptation('lymphVessel')).toEqual({ ok: true });
    });
  });

  describe('Immunopedia', () => {
    const richConfig: GameConfig = { ...config, startingAtp: 1e6 };
    const withMacrophage: MetaProgress = { ...newMetaProgress(), adaptations: { ...noAdaptations, macrophage: 1 } };

    it('discovers the Lymph Node with the first Run, saves it and announces it', () => {
      const saved = vi.fn();
      const controller = createController({ onImmunopediaChange: saved });
      expect(controller.immunopedia).toEqual({ discovered: ['lymphNode'], unread: ['lymphNode'] });
      expect(saved).toHaveBeenLastCalledWith({ discovered: ['lymphNode'], unread: ['lymphNode'] });
      expect(controller.discoveryNotice?.entryIds).toEqual(['lymphNode']);
    });

    it('discovers Entries as the Run goes on, adding them to the notice still shown', () => {
      const controller = createController({ config: richConfig, progress: withMacrophage });
      const listener = vi.fn();
      controller.subscribe(listener);
      const firstNotice = controller.discoveryNotice!;
      controller.placeImmuneCell(0, 'macrophage');
      expect(listener).toHaveBeenCalled();
      expect(controller.immunopedia.discovered).toEqual(['lymphNode', 'macrophage']);
      expect(controller.discoveryNotice?.entryIds).toEqual(['lymphNode', 'macrophage']);
      expect(controller.discoveryNotice?.id).not.toBe(firstNotice.id);

      controller.dismissDiscoveryNotice();
      expect(controller.discoveryNotice).toBeNull();
      controller.contract();
      expect(controller.discoveryNotice?.entryIds).toEqual(['immunologicalMemory']);
    });

    it('drops the notice with a New Run (it belongs to the Run it came from)', () => {
      const controller = createController();
      controller.contract();
      expect(controller.discoveryNotice).not.toBeNull();
      controller.newRun();
      expect(controller.discoveryNotice).toBeNull();
    });

    it('keeps saved Entries and only announces new ones', () => {
      const saved = vi.fn();
      const controller = createController({ immunopedia: { discovered: ['lymphNode', 'fever'], unread: [] }, onImmunopediaChange: saved });
      expect(controller.immunopedia).toEqual({ discovered: ['lymphNode', 'fever'], unread: [] });
      expect(saved).not.toHaveBeenCalled();
      expect(controller.discoveryNotice).toBeNull();
    });

    it('opening pauses a running Run, shows the chosen Entry and marks it read; closing restores the pause state', () => {
      const saved = vi.fn();
      const controller = createController({ onImmunopediaChange: saved });
      controller.openImmunopedia('lymphNode');
      expect(controller.immunopediaOpen).toBe(true);
      expect(controller.paused).toBe(true);
      expect(controller.openEntryId).toBe('lymphNode');
      expect(controller.immunopedia.unread).toEqual([]);
      expect(saved).toHaveBeenLastCalledWith({ discovered: ['lymphNode'], unread: [] });
      controller.closeImmunopedia();
      expect(controller.immunopediaOpen).toBe(false);
      expect(controller.paused).toBe(false);

      controller.setPaused(true);
      controller.openImmunopedia();
      controller.closeImmunopedia();
      expect(controller.paused).toBe(true);
    });

    it('opens on the first unread Entry, else the first discovered; never on an undiscovered one', () => {
      const controller = createController({ immunopedia: { discovered: ['lymphNode', 'macrophage', 'fever'], unread: ['fever'] } });
      controller.openImmunopedia();
      expect(controller.openEntryId).toBe('fever');
      controller.openImmunopedia('apoptosis');
      expect(controller.openEntryId).toBe('fever');
      controller.openImmunopedia('macrophage');
      expect(controller.openEntryId).toBe('macrophage');
      controller.closeImmunopedia();
      controller.openImmunopedia();
      expect(controller.openEntryId).toBe('lymphNode');
    });

    it('marks an Entry read and notifies', () => {
      const controller = createController();
      const listener = vi.fn();
      controller.subscribe(listener);
      controller.markEntryRead('lymphNode');
      expect(controller.immunopedia.unread).toEqual([]);
      expect(listener).toHaveBeenCalledTimes(1);
      controller.markEntryRead('lymphNode');
      expect(listener).toHaveBeenCalledTimes(1);
    });
  });

  describe('settings', () => {
    it('pause a running Run while open and restore the pause state on closing', () => {
      const controller = createController();
      controller.openSettings();
      expect(controller.settingsOpen).toBe(true);
      expect(controller.paused).toBe(true);
      expect(controller.nudge).toBeNull();
      controller.closeSettings();
      expect(controller.settingsOpen).toBe(false);
      expect(controller.paused).toBe(false);

      controller.setPaused(true);
      controller.openSettings();
      controller.closeSettings();
      expect(controller.paused).toBe(true);
    });

    it('and the Immunopedia replace each other, and the Run goes on after the last one closes', () => {
      const controller = createController();
      controller.openImmunopedia();
      controller.openSettings();
      expect([controller.immunopediaOpen, controller.settingsOpen, controller.paused]).toEqual([false, true, true]);
      controller.openImmunopedia();
      expect([controller.immunopediaOpen, controller.settingsOpen, controller.paused]).toEqual([true, false, true]);
      controller.closeImmunopedia();
      expect(controller.paused).toBe(false);
    });

    it('stay closed under the Welcome back card, which keeps the Run paused when it comes over them', () => {
      const awayConfig: GameConfig = { ...config, offlineGain: { fraction: 0.1, maxAwayHours: 8, minAwaySeconds: 60 } };
      const controller = createController({ config: awayConfig, progress: { ...newMetaProgress(), bestMemoryPerMinute: 12 } });
      controller.openSettings();
      controller.applyOfflineGain(3600);
      controller.closeSettings();
      expect(controller.paused).toBe(true);
      controller.openSettings();
      expect(controller.settingsOpen).toBe(false);
    });
  });

  describe('Nudges', () => {
    const richConfig: GameConfig = { ...config, startingAtp: 1e9 };
    const unlocked: MetaProgress = { ...newMetaProgress(), adaptations: { ...noAdaptations, macrophage: 1, fever: 1 } };

    it('shows the active Nudge and marks each done by doing what it asks, saving every change', () => {
      const onNudgesDoneChange = vi.fn();
      const controller = createController({ config: richConfig, progress: unlocked, onNudgesDoneChange });
      expect(controller.nudge).toBe('placeImmuneCell');
      controller.placeImmuneCell(0, 'macrophage');
      expect(controller.nudge).toBe('runUpgrades');
      controller.purchaseRunUpgrade('damage');
      expect(controller.nudge).toBe('levelUp');
      controller.purchaseImmuneCellLevel(0);
      expect(controller.nudge).toBe('ability');
      controller.castAbility('fever');
      expect(controller.nudge).toBeNull();
      expect(controller.nudgesDone).toEqual(['placeImmuneCell', 'runUpgrades', 'levelUp', 'ability']);
      expect(onNudgesDoneChange).toHaveBeenCalledTimes(4);
      expect(onNudgesDoneChange).toHaveBeenLastCalledWith(['placeImmuneCell', 'runUpgrades', 'levelUp', 'ability']);
    });

    it('counts an action as done even before its Nudge showed', () => {
      const controller = createController({ config: richConfig, progress: unlocked });
      controller.castAbility('fever');
      expect(controller.nudgesDone).toEqual(['ability']);
    });

    it('keeps Nudges done from the save, and a dismissed Nudge counts as done', () => {
      const onNudgesDoneChange = vi.fn();
      const controller = createController({ config: richConfig, progress: unlocked, nudgesDone: ['placeImmuneCell'], onNudgesDoneChange });
      expect(controller.nudge).toBe('runUpgrades');
      const listener = vi.fn();
      controller.subscribe(listener);
      controller.dismissNudge('runUpgrades');
      expect(controller.nudge).toBe('ability');
      expect(onNudgesDoneChange).toHaveBeenCalledWith(['placeImmuneCell', 'runUpgrades']);
      expect(listener).toHaveBeenCalled();
    });

    it('hides the Nudge while the Immunopedia or the Welcome back card is open', () => {
      const awayConfig: GameConfig = { ...richConfig, offlineGain: { fraction: 0.1, maxAwayHours: 8, minAwaySeconds: 60 } };
      const controller = createController({ config: awayConfig, progress: { ...unlocked, bestMemoryPerMinute: 12 } });
      controller.openImmunopedia();
      expect(controller.nudge).toBeNull();
      controller.closeImmunopedia();
      expect(controller.nudge).toBe('placeImmuneCell');
      controller.applyOfflineGain(3600);
      expect(controller.nudge).toBeNull();
      controller.dismissOfflineGain();
      expect(controller.nudge).toBe('placeImmuneCell');
    });
  });
});

