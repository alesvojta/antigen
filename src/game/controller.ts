import type { AbilityId, AdaptationId, DifferentiatedTypeId, GameConfig, ImmuneCellTypeId, RunUpgradeId } from '../data/config';
import {
  advanceRun,
  applyOfflineGain,
  castAbility,
  createRun,
  canDifferentiate,
  differentiate,
  differentiatedTypesOf,
  immuneCellKind,
  isSupportKind,
  maxGameSpeed,
  newMetaProgress,
  offlineGain,
  placeImmuneCell,
  purchaseAdaptation,
  purchaseImmuneCellLevel,
  purchaseRunUpgrade,
  recordRunEnd,
  contract,
  slotIndicesInReach,
  triggerApoptosis,
  type AbilityCastResult,
  type AdaptationPurchaseResult,
  type ApoptosisResult,
  type DifferentiationResult,
  type LevelPurchaseResult,
  type MetaProgress,
  type OfflineGain,
  type PlacementResult,
  type PurchaseResult,
  type Run,
  type RunEndRecord,
} from '../sim';
import { immuneCellStatsInSlot } from '../sim';
import type { EntryId } from '../data/immunopedia';
import {
  discoverEntries,
  entriesEncountered,
  markEntryRead,
  newImmunopediaProgress,
  type ImmunopediaProgress,
} from './immunopedia';
import { activeNudge, markNudgeDone, type NudgeId } from './nudges';

/**
 * Entries just discovered, for the short notice beside the Immunopedia
 * button. A new `id` (re)starts the notice; Entries discovered while it is
 * still shown are added to it.
 */
export interface DiscoveryNotice {
  readonly id: number;
  readonly entryIds: readonly EntryId[];
}

/** An Offline Gain to show the player: what was paid and how long the game was away (uncapped). */
export interface OfflineGainReport extends OfflineGain {
  readonly awaySeconds: number;
}

/** Game speed multipliers the player can pick; 2× needs the Acceleration Adaptation. */
export type GameSpeed = 1 | 2;

export type AdaptationPurchaseOutcome =
  | { readonly ok: true }
  | Extract<AdaptationPurchaseResult, { readonly ok: false }>;

/** Longest real frame time fed to the simulation, so a backgrounded tab doesn't fast-forward. */
export const MAX_FRAME_SECONDS = 0.25;
/** UI listeners are notified at most this often while the simulation runs. */
export const UI_NOTIFY_INTERVAL_SECONDS = 0.1;

export interface FrameScheduler {
  request(callback: (timeMs: number) => void): number;
  cancel(handle: number): void;
}

export interface GameControllerOptions {
  readonly config: GameConfig;
  /** Seed for each new Run. Outside src/sim, so wall-clock/Math.random sources are fine. */
  readonly nextSeed?: () => number;
  /** Defaults to requestAnimationFrame. Injectable for tests. */
  readonly scheduler?: FrameScheduler;
  /** Meta progression to start from (e.g. loaded from the save). Defaults to a fresh one. */
  readonly progress?: MetaProgress;
  /** Called with the new meta progression after every Run End and Adaptation purchase (to save it). */
  readonly onProgressChange?: (progress: MetaProgress) => void;
  /** Discovered and unread Entries to start from (e.g. loaded from the save). Defaults to none. */
  readonly immunopedia?: ImmunopediaProgress;
  /** Called with the new Immunopedia progress whenever an Entry is discovered or read (to save it). */
  readonly onImmunopediaChange?: (immunopedia: ImmunopediaProgress) => void;
  /** Nudges done to start from (e.g. loaded from the save). Defaults to none. */
  readonly nudgesDone?: readonly NudgeId[];
  /** Called with the Nudges done whenever one is done or dismissed (to save them). */
  readonly onNudgesDoneChange?: (nudgesDone: readonly NudgeId[]) => void;
}

type Listener = () => void;
/** Called every animation frame after the simulation advanced, with real seconds since the last frame. */
type FrameListener = (run: Run, realSeconds: number) => void;

const defaultSeed = () => (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;

const animationFrameScheduler: FrameScheduler = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (handle) => cancelAnimationFrame(handle),
};

/**
 * Owns the current Run, the frame loop, pause and speed. Rendering subscribes
 * per frame (`onFrame`), the UI subscribes to throttled change notifications
 * (`subscribe`). Neither owns game logic; all of it stays in src/sim.
 */
export class GameController {
  private currentRun: Run;
  private currentSpeed: GameSpeed = 1;
  private isPaused = false;
  private readonly listeners = new Set<Listener>();
  private readonly frameListeners = new Set<FrameListener>();
  private readonly config: GameConfig;
  private readonly nextSeed: () => number;
  private readonly scheduler: FrameScheduler;
  private frameHandle: number | null = null;
  private lastFrameMs: number | null = null;
  private secondsSinceNotify = 0;
  private currentProgress: MetaProgress;
  private currentRunEndRecord: RunEndRecord | null = null;
  private currentOfflineGain: OfflineGainReport | null = null;
  private currentSelectedSlotIndex: number | null = null;
  private currentSlotMenuSlotIndex: number | null = null;
  private currentPreviewedImmuneCellTypeId: ImmuneCellTypeId | null = null;
  private currentHoveredSlotIndex: number | null = null;
  private currentPreviewedDifferentiation: {
    readonly slotIndex: number;
    readonly differentiatedTypeId: DifferentiatedTypeId;
  } | null = null;
  private readonly onProgressChange: (progress: MetaProgress) => void;
  private currentImmunopedia: ImmunopediaProgress;
  private readonly onImmunopediaChange: (immunopedia: ImmunopediaProgress) => void;
  private currentDiscoveryNotice: DiscoveryNotice | null = null;
  private nextDiscoveryNoticeId = 1;
  private currentOpenEntryId: EntryId | null = null;
  private isImmunopediaOpen = false;
  private isSettingsOpen = false;
  /** Pause state from before the Immunopedia or the settings opened (only one of them is open at a time). */
  private pausedBeforeOverlay = false;
  private currentNudgesDone: readonly NudgeId[];
  /** Whether the current Run is the next one, waiting unstarted behind the Memory Tree (rebuilt as Adaptations are bought). */
  private isNextRunWaiting = false;
  private readonly onNudgesDoneChange: (nudgesDone: readonly NudgeId[]) => void;

  constructor(options: GameControllerOptions) {
    this.config = options.config;
    this.nextSeed = options.nextSeed ?? defaultSeed;
    this.scheduler = options.scheduler ?? animationFrameScheduler;
    this.currentProgress = options.progress ?? newMetaProgress();
    this.onProgressChange = options.onProgressChange ?? (() => {});
    this.currentImmunopedia = options.immunopedia ?? newImmunopediaProgress();
    this.onImmunopediaChange = options.onImmunopediaChange ?? (() => {});
    this.currentNudgesDone = options.nudgesDone ?? [];
    this.onNudgesDoneChange = options.onNudgesDoneChange ?? (() => {});
    this.currentRun = this.createRun();
    this.discoverEntries();
  }

  /** Discovered and unread Entries of the Immunopedia. */
  get immunopedia(): ImmunopediaProgress {
    return this.currentImmunopedia;
  }

  /** Entries discovered recently, for the notice beside the Immunopedia button; null when there is none to show. */
  get discoveryNotice(): DiscoveryNotice | null {
    return this.currentDiscoveryNotice;
  }

  /** The notice about new Entries ran out (or was clicked). */
  dismissDiscoveryNotice(): void {
    if (!this.currentDiscoveryNotice) return;
    this.currentDiscoveryNotice = null;
    this.notify();
  }

  /** Nudges the player has done or dismissed. */
  get nudgesDone(): readonly NudgeId[] {
    return this.currentNudgesDone;
  }

  /**
   * The Nudge to show over the Run (docs/design/progressive-reveal.md), or
   * null; none while the Immunopedia, the settings or the Welcome back card covers the Run.
   */
  get nudge(): NudgeId | null {
    if (this.isImmunopediaOpen || this.isSettingsOpen || this.currentOfflineGain) return null;
    return activeNudge(this.currentRun, this.currentNudgesDone);
  }

  /** The player closed a Nudge: it counts as done and never shows again. */
  dismissNudge(nudgeId: NudgeId): void {
    if (!this.markNudgeDone(nudgeId)) return;
    this.notify();
  }

  get immunopediaOpen(): boolean {
    return this.isImmunopediaOpen;
  }

  /** The Entry shown in the open Immunopedia, or null while it is closed. */
  get openEntryId(): EntryId | null {
    return this.currentOpenEntryId;
  }

  /**
   * Opens the Immunopedia (or, already open, switches the Entry) on a
   * discovered Entry: the one asked for, else the first unread, else the first
   * discovered. The shown Entry becomes read. Opening pauses the Run; closing
   * restores the pause state from before.
   */
  openImmunopedia(entryId?: EntryId): void {
    this.closeSettings();
    const { discovered, unread } = this.currentImmunopedia;
    const shown =
      entryId !== undefined && discovered.includes(entryId)
        ? entryId
        : this.isImmunopediaOpen && entryId !== undefined
          ? this.currentOpenEntryId
          : (unread[0] ?? discovered[0] ?? null);
    if (!this.isImmunopediaOpen) {
      this.isImmunopediaOpen = true;
      this.pauseForOverlay();
    }
    this.currentOpenEntryId = shown;
    if (shown) this.changeImmunopedia(markEntryRead(this.currentImmunopedia, shown));
    this.notify();
  }

  closeImmunopedia(): void {
    if (!this.isImmunopediaOpen) return;
    this.isImmunopediaOpen = false;
    this.currentOpenEntryId = null;
    this.restorePauseAfterOverlay();
    this.notify();
  }

  get settingsOpen(): boolean {
    return this.isSettingsOpen;
  }

  /**
   * Opens the settings over the Run or the Memory Tree, in place of an open
   * Immunopedia; not under the Welcome back card. Pauses the Run like the Immunopedia.
   */
  openSettings(): void {
    if (this.isSettingsOpen || this.currentOfflineGain) return;
    this.closeImmunopedia();
    this.isSettingsOpen = true;
    this.pauseForOverlay();
    this.notify();
  }

  closeSettings(): void {
    if (!this.isSettingsOpen) return;
    this.isSettingsOpen = false;
    this.restorePauseAfterOverlay();
    this.notify();
  }

  private pauseForOverlay(): void {
    this.pausedBeforeOverlay = this.isPaused;
    this.isPaused = true;
  }

  private restorePauseAfterOverlay(): void {
    // The Welcome back card that came meanwhile keeps the Run paused behind it.
    this.isPaused = this.pausedBeforeOverlay || this.currentOfflineGain !== null;
  }

  /** Marks an Entry read (no change if it is not unread). */
  markEntryRead(entryId: EntryId): void {
    const next = markEntryRead(this.currentImmunopedia, entryId);
    if (next === this.currentImmunopedia) return;
    this.changeImmunopedia(next);
    this.notify();
  }

  /** Memory, Adaptations, Best Wave and Runs completed, as of now. */
  get progress(): MetaProgress {
    return this.currentProgress;
  }

  /** Memory Payout and Best Wave outcome of the current Run, once it has ended. */
  get runEndRecord(): RunEndRecord | null {
    return this.currentRunEndRecord;
  }

  /** Offline Gain the player has not dismissed yet (the Welcome back card), or null. */
  get offlineGain(): OfflineGainReport | null {
    return this.currentOfflineGain;
  }

  /**
   * Pays the Offline Gain for `awaySeconds` away from the game (measured by
   * the caller, src/game/offlineClock.ts) and saves it. A gain arriving while
   * the last one is still shown adds to it. Nothing earned: nothing changes.
   * The card dims the battlefield, so a Run in progress pauses behind it.
   */
  applyOfflineGain(awaySeconds: number): void {
    const gain = offlineGain(this.config, this.currentProgress, awaySeconds);
    if (gain.memory <= 0) return;
    this.changeProgress(applyOfflineGain(this.currentProgress, gain));
    const shown = this.currentOfflineGain;
    this.currentOfflineGain = shown
      ? {
          awaySeconds: shown.awaySeconds + awaySeconds,
          memory: shown.memory + gain.memory,
          countedSeconds: shown.countedSeconds + gain.countedSeconds,
          capped: shown.capped || gain.capped,
        }
      : { awaySeconds, ...gain };
    this.isPaused = true;
    this.notify();
  }

  /** The player closed the Welcome back card. */
  dismissOfflineGain(): void {
    if (!this.currentOfflineGain) return;
    this.currentOfflineGain = null;
    this.notify();
  }

  /** Fastest game speed the player may pick (Acceleration). */
  get maxSpeed(): number {
    return maxGameSpeed(this.config, this.currentProgress.adaptations);
  }

  get run(): Run {
    return this.currentRun;
  }

  /** The Slot the player selected (on the battlefield or in the panel), or null. */
  get selectedSlotIndex(): number | null {
    return this.currentSelectedSlotIndex;
  }

  /** The Slot whose menu is open on the battlefield (placement, quick Level up), or null. */
  get slotMenuSlotIndex(): number | null {
    return this.currentSlotMenuSlotIndex;
  }

  /** The Slot under the pointer on the battlefield (locked ones included), or null: its Slot Site bubble shows. */
  get hoveredSlotIndex(): number | null {
    return this.currentHoveredSlotIndex;
  }

  /** The renderer reports the Slot under the pointer (null when none); the UI is notified on change. */
  hoverSlot(slotIndex: number | null): void {
    if (this.currentHoveredSlotIndex === slotIndex) return;
    this.currentHoveredSlotIndex = slotIndex;
    this.notify();
  }

  /** The Immune Cell Type the player is hovering or focusing in the open Slot menu, or null. */
  get previewedImmuneCellTypeId(): ImmuneCellTypeId | null {
    return this.currentPreviewedImmuneCellTypeId;
  }

  /**
   * Previews an Immune Cell Type's range while its option in the open Slot menu
   * is hovered or focused (null ends the preview). Ignored without an open menu;
   * the preview ends when the menu closes or moves to another Slot. The
   * renderer reads it every frame, so UI listeners are not notified.
   */
  previewImmuneCellType(immuneCellTypeId: ImmuneCellTypeId | null): void {
    if (this.currentSlotMenuSlotIndex === null) return;
    this.currentPreviewedImmuneCellTypeId = immuneCellTypeId;
  }

  /**
   * Range to show around a Slot on the battlefield (0 = none): its Immune
   * Cell's range; for an empty Slot, the range (in this Slot, its Slot Site
   * bonus included) of the Immune Cell Type previewed
   * in its open Slot menu, else of the only unlocked Immune Cell Type. With
   * several unlocked and none previewed nothing is shown, as any single range would be a guess.
   * A Dendritic Cell never attacks: its reach is `presentationRangePreview`.
   */
  slotRangePreview(slotIndex: number): number {
    const slot = this.currentRun.slots[slotIndex];
    if (!slot) return 0;
    if (slot.immuneCell) return isSupportKind(immuneCellKind(slot.immuneCell)) ? 0 : slot.immuneCell.range;
    const immuneCellTypeId = this.previewedOrOnlyImmuneCellTypeId(slotIndex);
    if (!immuneCellTypeId || isSupportKind(immuneCellTypeId)) return 0;
    return immuneCellStatsInSlot(this.config, immuneCellTypeId, 1, slot.slotSite).range;
  }

  /**
   * Reach of Antigen Presentation to show around a Slot (0 = none), apart from
   * the attack range (a Dendritic Cell never attacks): its Dendritic Cell's
   * reach; for an empty Slot, the reach of a Dendritic Cell previewed in its
   * open Slot menu.
   */
  presentationRangePreview(slotIndex: number): number {
    const slot = this.currentRun.slots[slotIndex];
    if (!slot) return 0;
    if (slot.immuneCell) return slot.immuneCell.antigenPresentation?.range ?? 0;
    const immuneCellTypeId = this.previewedOrOnlyImmuneCellTypeId(slotIndex);
    if (!immuneCellTypeId || !isSupportKind(immuneCellTypeId)) return 0;
    return immuneCellStatsInSlot(this.config, immuneCellTypeId, 1, slot.slotSite).antigenPresentation?.range ?? 0;
  }

  /**
   * While a Dendritic Cell is previewed in the open Slot menu of an empty Slot:
   * the Slots whose (fighting) Immune Cells it would boost there, to highlight
   * on the battlefield. Empty otherwise.
   */
  presentationPreviewSlotIndices(): number[] {
    const slotIndex = this.currentSlotMenuSlotIndex;
    if (slotIndex === null || this.currentRun.slots[slotIndex]?.immuneCell) return [];
    const range = this.presentationRangePreview(slotIndex);
    if (range <= 0) return [];
    return slotIndicesInReach(this.currentRun, slotIndex, range).filter((index) => {
      const immuneCell = this.currentRun.slots[index]?.immuneCell;
      return immuneCell !== null && immuneCell !== undefined && !isSupportKind(immuneCellKind(immuneCell));
    });
  }

  /**
   * Previews a Differentiated Type of the Immune Cell in a Slot while its
   * choice button (Slot menu or panel card) is hovered or focused; null ends
   * the preview. It also ends with the choice, when the Slot menu closes or
   * moves, when the selection changes and with a new Run. The renderer reads
   * it every frame, so UI listeners are not notified.
   */
  previewDifferentiation(slotIndex: number | null, differentiatedTypeId?: DifferentiatedTypeId): void {
    this.currentPreviewedDifferentiation =
      slotIndex === null || differentiatedTypeId === undefined ? null : { slotIndex, differentiatedTypeId };
  }

  /**
   * Range the Immune Cell in a Slot would have as the previewed Differentiated
   * Type at its current Level, shown as a dashed circle beside its current
   * range; 0 when nothing is previewed there, the type is not one it can
   * become now, or the range would not change.
   */
  differentiationRangePreview(slotIndex: number): number {
    const preview = this.currentPreviewedDifferentiation;
    if (!preview || preview.slotIndex !== slotIndex) return 0;
    const slot = this.currentRun.slots[slotIndex];
    const immuneCell = slot?.immuneCell;
    if (!slot || !immuneCell || !canDifferentiate(immuneCell, this.config)) return 0;
    if (!differentiatedTypesOf(this.config, immuneCell.immuneCellTypeId).includes(preview.differentiatedTypeId)) return 0;
    const range = immuneCellStatsInSlot(this.config, preview.differentiatedTypeId, immuneCell.level, slot.slotSite).range;
    return range === immuneCell.range ? 0 : range;
  }

  get speed(): GameSpeed {
    return this.currentSpeed;
  }

  get paused(): boolean {
    return this.isPaused;
  }

  /** The next Run waits behind the Memory Tree (from `prepareNextRun` until `newRun`): the Memory Tree is shown. */
  get nextRunWaiting(): boolean {
    return this.isNextRunWaiting;
  }

  start(): void {
    if (this.frameHandle !== null) return;
    this.lastFrameMs = null;
    this.frameHandle = this.scheduler.request(this.onAnimationFrame);
  }

  stop(): void {
    if (this.frameHandle !== null) this.scheduler.cancel(this.frameHandle);
    this.frameHandle = null;
  }

  /**
   * Advances the game by `realSeconds` of wall time (clamped, scaled by speed,
   * zero while paused), notifies frame listeners and, throttled, UI listeners.
   */
  tick(realSeconds: number): void {
    const frameSeconds = Math.min(Math.max(realSeconds, 0), MAX_FRAME_SECONDS);
    const run = this.currentRun;
    const wasRunning = run.runEnd === null;
    if (!this.isPaused) advanceRun(run, frameSeconds * this.currentSpeed);

    for (const listener of this.frameListeners) listener(run, frameSeconds);

    this.secondsSinceNotify += frameSeconds;
    const justEnded = wasRunning && run.runEnd !== null;
    if (justEnded) this.recordRunEnd();
    if (justEnded || this.secondsSinceNotify >= UI_NOTIFY_INTERVAL_SECONDS - 1e-9) this.notify();
  }

  setPaused(paused: boolean): void {
    if (this.isPaused === paused) return;
    this.isPaused = paused;
    this.notify();
  }

  togglePause(): void {
    this.setPaused(!this.isPaused);
  }

  /** Returns false (and keeps the speed) if the speed is not unlocked yet. */
  setSpeed(speed: GameSpeed): boolean {
    if (speed > this.maxSpeed) return false;
    if (this.currentSpeed === speed) return true;
    this.currentSpeed = speed;
    this.notify();
    return true;
  }

  purchaseRunUpgrade(upgradeId: RunUpgradeId): PurchaseResult {
    const result = purchaseRunUpgrade(this.currentRun, upgradeId);
    if (result.ok) this.doneAfter('runUpgrades');
    return result;
  }

  /** Places an Immune Cell Type into an empty unlocked Slot for ATP. */
  placeImmuneCell(slotIndex: number, immuneCellTypeId: ImmuneCellTypeId): PlacementResult {
    const result = placeImmuneCell(this.currentRun, slotIndex, immuneCellTypeId);
    if (result.ok) this.doneAfter('placeImmuneCell');
    return result;
  }

  /** Buys the next Level of the Immune Cell in a Slot. */
  purchaseImmuneCellLevel(slotIndex: number): LevelPurchaseResult {
    const result = purchaseImmuneCellLevel(this.currentRun, slotIndex);
    if (result.ok) this.doneAfter('levelUp');
    return result;
  }

  /** Differentiation of the Immune Cell in a Slot into one of its Differentiated Types (once, free). */
  differentiate(slotIndex: number, differentiatedTypeId: DifferentiatedTypeId): DifferentiationResult {
    const result = differentiate(this.currentRun, slotIndex, differentiatedTypeId);
    if (result.ok) {
      this.currentPreviewedDifferentiation = null;
      this.notify();
    }
    return result;
  }

  /** Apoptosis of the Immune Cell in a Slot: the Slot is freed and part of the ATP invested comes back. */
  triggerApoptosis(slotIndex: number): ApoptosisResult {
    const result = triggerApoptosis(this.currentRun, slotIndex);
    if (result.ok) this.notify();
    return result;
  }

  /** Casts an Ability; works while paused too (its effect and Cooldown run once the game goes on). */
  castAbility(abilityId: AbilityId): AbilityCastResult {
    const result = castAbility(this.currentRun, abilityId);
    if (result.ok) this.doneAfter('ability');
    return result;
  }

  /**
   * Selects an unlocked Slot (null clears the selection); locked Slots are
   * ignored. Selecting another Slot closes the Slot menu.
   */
  selectSlot(slotIndex: number | null): void {
    if (slotIndex !== null && !this.currentRun.slots[slotIndex]?.unlocked) return;
    if (this.currentSelectedSlotIndex === slotIndex) return;
    this.currentSelectedSlotIndex = slotIndex;
    this.currentPreviewedDifferentiation = null;
    if (this.currentSlotMenuSlotIndex !== slotIndex) this.setSlotMenuSlotIndex(null);
    this.notify();
  }

  /**
   * A tap on a Slot on the battlefield: selects it and opens its Slot menu, or,
   * if that menu is already open, closes it and clears the selection.
   */
  tapSlot(slotIndex: number): void {
    if (!this.currentRun.slots[slotIndex]?.unlocked) return;
    const open = this.currentSlotMenuSlotIndex === slotIndex;
    this.currentSelectedSlotIndex = open ? null : slotIndex;
    this.setSlotMenuSlotIndex(open ? null : slotIndex);
    this.notify();
  }

  /** A tap on the battlefield outside any Slot: clears the selection and closes the Slot menu. */
  tapBattlefield(): void {
    if (this.currentSelectedSlotIndex === null && this.currentSlotMenuSlotIndex === null) return;
    this.currentSelectedSlotIndex = null;
    this.setSlotMenuSlotIndex(null);
    this.notify();
  }

  /** Closes the Slot menu; the Slot stays selected. */
  closeSlotMenu(): void {
    if (this.currentSlotMenuSlotIndex === null) return;
    this.setSlotMenuSlotIndex(null);
    this.notify();
  }

  contract(): void {
    if (this.currentRun.runEnd) return;
    contract(this.currentRun);
    this.recordRunEnd();
    this.notify();
  }

  /**
   * Buys the next level of an Adaptation with Memory; it applies from the next
   * Run. The next Run waiting behind the Memory Tree is rebuilt with the same
   * seed, so the panel and battlefield show the Adaptation at once.
   */
  purchaseAdaptation(adaptationId: AdaptationId): AdaptationPurchaseOutcome {
    const result = purchaseAdaptation(this.config, this.currentProgress, adaptationId);
    if (!result.ok) return result;
    this.changeProgress(result.progress);
    if (this.isNextRunWaiting) this.currentRun = this.createRun(this.currentRun.seed);
    this.notify();
    return { ok: true };
  }

  /**
   * The Memory Tree opens: the next Run, fresh and paused, waits behind it and
   * follows every Adaptation bought there. New Run starts it.
   */
  prepareNextRun(): void {
    this.replaceRun(this.createRun());
    this.isPaused = true;
    this.isNextRunWaiting = true;
    this.notify();
  }

  /** Starts the next Run waiting behind the Memory Tree, or a fresh one shaped by the current Adaptations, and unpauses. */
  newRun(): void {
    if (!this.isNextRunWaiting) this.replaceRun(this.createRun());
    this.isNextRunWaiting = false;
    this.isPaused = false;
    this.notify();
  }

  private replaceRun(run: Run): void {
    this.currentRun = run;
    this.currentRunEndRecord = null;
    this.currentSelectedSlotIndex = null;
    this.currentHoveredSlotIndex = null;
    this.currentPreviewedDifferentiation = null;
    this.currentDiscoveryNotice = null;
    this.setSlotMenuSlotIndex(null);
  }

  /** Throttled change notifications for the UI. Returns an unsubscribe function. */
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Per-frame callbacks for the renderer. Returns an unsubscribe function. */
  onFrame(listener: FrameListener): () => void {
    this.frameListeners.add(listener);
    return () => this.frameListeners.delete(listener);
  }

  /** For an empty Slot: the Immune Cell Type previewed in its open Slot menu, else the only unlocked one, else null. */
  private previewedOrOnlyImmuneCellTypeId(slotIndex: number): ImmuneCellTypeId | null {
    const previewed = slotIndex === this.currentSlotMenuSlotIndex ? this.currentPreviewedImmuneCellTypeId : null;
    const types = this.currentRun.unlockedImmuneCellTypes;
    return previewed ?? (types.length === 1 ? types[0]! : null);
  }

  private createRun(seed: number = this.nextSeed()): Run {
    return createRun(this.config, seed, this.currentProgress.adaptations);
  }

  /** Opens, moves or closes (null) the Slot menu; a range preview belongs to the menu, so it ends with it (the Differentiation preview too). */
  private setSlotMenuSlotIndex(slotIndex: number | null): void {
    if (this.currentSlotMenuSlotIndex !== slotIndex) {
      this.currentPreviewedImmuneCellTypeId = null;
      this.currentPreviewedDifferentiation = null;
    }
    this.currentSlotMenuSlotIndex = slotIndex;
  }

  private recordRunEnd(): void {
    const runEnd = this.currentRun.runEnd;
    if (!runEnd || this.currentRunEndRecord) return;
    this.currentRunEndRecord = recordRunEnd(this.config, this.currentProgress, runEnd);
    this.changeProgress(this.currentRunEndRecord.progress);
  }

  /** Adds the Entries the current Run has revealed; new ones are saved and announced. */
  private discoverEntries(): void {
    const { progress, newEntries } = discoverEntries(this.currentImmunopedia, entriesEncountered(this.currentRun));
    if (newEntries.length === 0) return;
    this.changeImmunopedia(progress);
    const shown = this.currentDiscoveryNotice?.entryIds ?? [];
    this.currentDiscoveryNotice = { id: this.nextDiscoveryNoticeId++, entryIds: [...shown, ...newEntries] };
  }

  /** A player action succeeded: the Nudge asking for it is done; UI listeners are notified. */
  private doneAfter(nudgeId: NudgeId): void {
    this.markNudgeDone(nudgeId);
    this.notify();
  }

  /** Marks a Nudge done and saves it; false if it already was. */
  private markNudgeDone(nudgeId: NudgeId): boolean {
    const next = markNudgeDone(this.currentNudgesDone, nudgeId);
    if (next === this.currentNudgesDone) return false;
    this.currentNudgesDone = next;
    this.onNudgesDoneChange(next);
    return true;
  }

  private changeImmunopedia(immunopedia: ImmunopediaProgress): void {
    if (immunopedia === this.currentImmunopedia) return;
    this.currentImmunopedia = immunopedia;
    this.onImmunopediaChange(immunopedia);
  }

  private changeProgress(progress: MetaProgress): void {
    this.currentProgress = progress;
    this.onProgressChange(progress);
  }

  /** Notifies UI listeners; Entries the Run revealed since the last notification are discovered first. */
  private notify(): void {
    this.discoverEntries();
    this.secondsSinceNotify = 0;
    for (const listener of this.listeners) listener();
  }

  private readonly onAnimationFrame = (timeMs: number): void => {
    const realSeconds = this.lastFrameMs === null ? 0 : (timeMs - this.lastFrameMs) / 1000;
    this.lastFrameMs = timeMs;
    this.frameHandle = this.scheduler.request(this.onAnimationFrame);
    this.tick(realSeconds);
  };
}
