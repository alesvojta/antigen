import { adaptationIds, config as gameConfig, type AdaptationId } from '../data/config';
import { entryIds } from '../data/immunopedia';
import { entriesFromPastProgress, newImmunopediaProgress, type ImmunopediaProgress } from '../game/immunopedia';
import { nudgeIds, nudgesDoneFromPastProgress, type NudgeId } from '../game/nudges';
import type { Language, NumberNotation } from '../i18n';
import { newMetaProgress, noAdaptations, type AdaptationLevels, type MetaProgress } from '../sim';

/**
 * Persistent save (DESIGN: Save): localStorage, JSON with a version number
 * and a chain of migrations from the first version. Holds only what survives
 * between Runs; a Run in progress is never saved.
 */
export interface SaveData {
  readonly progress: MetaProgress;
  /** Language picked by the player; null = follow the browser. */
  readonly language: Language | null;
  /** UI preference: which collapsible sections of the side panel are collapsed. */
  readonly collapsedPanelSections: CollapsedPanelSections;
  /** UI preference: where each floating window over the battlefield sits and whether it is collapsed. */
  readonly floatingWindows: FloatingWindows;
  /** UI preference: sound volume and mute (docs/design/audio.md: Ovládání). */
  readonly audio: AudioSettings;
  /** UI preference: K/M/B/T suffixes or scientific notation (docs/design/accessibility.md). */
  readonly numberNotation: NumberNotation;
  /**
   * When the game was last seen running (epoch ms), for the Offline Gain
   * (docs/design/offline-gain.md); null = never, or unreadable.
   */
  readonly lastSeenAt: number | null;
  /** Discovered and unread Entries (docs/design/immunopedia.md). */
  readonly immunopedia: ImmunopediaProgress;
  /** Nudges the player has done or dismissed, in `nudgeIds` order (docs/design/progressive-reveal.md). */
  readonly nudgesDone: readonly NudgeId[];
}

export interface AudioSettings {
  readonly muted: boolean;
  /** 0–1. */
  readonly volume: number;
}

/** Sound on at half volume; a missing or unreadable value starts at its default. */
export const defaultAudioSettings: AudioSettings = { muted: false, volume: 0.5 };

/** Collapsible sections of the side panel. */
export const panelSectionIds = ['runUpgrades', 'immuneCells'] as const;
export type PanelSectionId = (typeof panelSectionIds)[number];
/** Per section: true = collapsed. */
export type CollapsedPanelSections = Readonly<Record<PanelSectionId, boolean>>;

/**
 * Run Upgrades start expanded, the others collapsed (to keep the panel short).
 * A section missing from a save (added after it was written) starts at its default.
 */
export const defaultCollapsedPanelSections: CollapsedPanelSections = {
  runUpgrades: false,
  immuneCells: true,
};

/** Floating windows over the battlefield. */
export const floatingWindowIds = ['damage', 'pathogenLegend'] as const;
export type FloatingWindowId = (typeof floatingWindowIds)[number];

export const windowCorners = ['topLeft', 'topRight', 'bottomLeft', 'bottomRight'] as const;
export type WindowCorner = (typeof windowCorners)[number];

/**
 * Where a floating window sits: anchored to the nearest corner of the
 * battlefield, `offsetX`/`offsetY` CSS pixels in from that corner's edges, so
 * it keeps its distance from that corner when the battlefield resizes.
 */
export interface FloatingWindowPlacement {
  readonly corner: WindowCorner;
  readonly offsetX: number;
  readonly offsetY: number;
}

/** UI preference for one floating window: placement, whether it is collapsed to its title bar and whether it shows at all (picked in the settings). */
export interface FloatingWindowState extends FloatingWindowPlacement {
  readonly collapsed: boolean;
  readonly visible: boolean;
}

export type FloatingWindows = Readonly<Record<FloatingWindowId, FloatingWindowState>>;

/** Distance of a window's default placement from its corner, in CSS pixels. */
export const FLOATING_WINDOW_MARGIN_PX = 12;

/**
 * Default placement per window (docs/design/resistance-mutation.md: Plovoucí okna), both shown and expanded: the
 * damage overview bottom left, the Pathogen legend top left.
 */
export const defaultFloatingWindows: FloatingWindows = {
  damage: { corner: 'bottomLeft', offsetX: FLOATING_WINDOW_MARGIN_PX, offsetY: FLOATING_WINDOW_MARGIN_PX, collapsed: false, visible: true },
  pathogenLegend: { corner: 'topLeft', offsetX: FLOATING_WINDOW_MARGIN_PX, offsetY: FLOATING_WINDOW_MARGIN_PX, collapsed: false, visible: true },
};

/** The subset of the Web Storage API the save needs (injectable for tests). */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const SAVE_KEY = 'antigen.save';
/** A save that could not be read is copied here before anything overwrites it. */
export const BACKUP_KEY = 'antigen.save.backup';

/** Upgrades a parsed save from version n to n + 1. */
export type Migration = (save: Record<string, unknown>) => Record<string, unknown>;

export interface SaveFormat {
  /** Version written by this build. */
  readonly version: number;
  /** `migrations[n]` upgrades a version n save to version n + 1. */
  readonly migrations: Readonly<Record<number, Migration>>;
}

/**
 * Version 2 added the Run counter: saves from before it have completed no Runs.
 * Version 3 added the boss counter: saves from before it have defeated no bosses.
 * Version 4 added the Offline Gain: saves from before it have no best Memory
 * per minute (so no Offline Gain until the next Run End) and no last seen time.
 * Version 5 added the Immunopedia: saves from before it have none, so loading
 * derives the Entries met from their progress, all read (`readImmunopedia`).
 * Version 6 added the Nudges: a player who has finished a Run gets them all
 * as done, a new player none.
 */
export const currentSaveFormat: SaveFormat = {
  version: 6,
  migrations: {
    1: (save) => ({ ...save, version: 2, runsCompleted: 0 }),
    2: (save) => ({ ...save, version: 3, bossesDefeated: 0 }),
    3: (save) => ({ ...save, version: 4, bestMemoryPerMinute: 0, lastSeenAt: null }),
    4: (save) => ({ ...save, version: 5, immunopedia: null }),
    5: (save) => ({ ...save, version: 6, nudgesDone: nudgesDoneFromPastProgress(Number(save['runsCompleted']) || 0) }),
  },
};

export interface LoadResult {
  /**
   * `empty`: nothing saved. `loaded`/`migrated`: save read (and upgraded).
   * `corrupt`: unreadable or from a newer build; backed up, starting fresh.
   * `unavailable`: storage cannot be read (e.g. disabled); playing without saving.
   */
  readonly status: 'empty' | 'loaded' | 'migrated' | 'corrupt' | 'unavailable';
}

const freshData = (): SaveData => ({
  progress: newMetaProgress(),
  language: null,
  collapsedPanelSections: defaultCollapsedPanelSections,
  floatingWindows: defaultFloatingWindows,
  audio: defaultAudioSettings,
  numberNotation: 'suffix',
  lastSeenAt: null,
  immunopedia: newImmunopediaProgress(),
  nudgesDone: [],
});

/** Holds the current save data and writes all of it on every update. */
export class SaveStore {
  private current: SaveData = freshData();

  constructor(
    private readonly storage: KeyValueStorage,
    private readonly format: SaveFormat = currentSaveFormat,
  ) {}

  get data(): SaveData {
    return this.current;
  }

  /** Reads the save from storage. Never throws: anything unreadable starts fresh. */
  load(): LoadResult {
    let raw: string | null;
    try {
      raw = this.storage.getItem(SAVE_KEY);
    } catch {
      this.current = freshData();
      return { status: 'unavailable' };
    }
    if (raw === null) {
      this.current = freshData();
      return { status: 'empty' };
    }

    const parsed = parseSave(raw, this.format);
    if (!parsed.ok) {
      this.current = freshData();
      try {
        this.storage.setItem(BACKUP_KEY, raw);
      } catch {
        // Nothing more we can do; the original is still under SAVE_KEY until the next write.
      }
      return { status: 'corrupt' };
    }
    this.current = parsed.data;
    return { status: parsed.migrated ? 'migrated' : 'loaded' };
  }

  /** Changes part of the save and writes it. Returns false if storage refused the write. */
  update(patch: Partial<SaveData>): boolean {
    this.current = { ...this.current, ...patch };
    try {
      this.storage.setItem(SAVE_KEY, serializeSave(this.current, this.format));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * The save as text to back up (docs/design/offline-gain.md: Export a import savu):
   * base64 of the same JSON that is written to storage.
   */
  exportSave(): string {
    return encodeBase64(serializeSave(this.current, this.format));
  }

  /**
   * Replaces the whole save with an imported one (from `parseImport`) and
   * writes it. Last seen becomes `nowMs`, so an old export grants no Offline
   * Gain for the time it lay around. The in-memory data becomes the imported
   * data too, so any later write (e.g. last seen on page unload) keeps it.
   * Returns false if storage refused the write.
   */
  importSave(data: SaveData, nowMs: number): boolean {
    this.current = { ...data, lastSeenAt: nowMs };
    return this.update({});
  }
}

/** The JSON written to storage (and, as base64, exported). */
function serializeSave(data: SaveData, format: SaveFormat): string {
  const { progress, language, collapsedPanelSections, floatingWindows, audio, numberNotation, lastSeenAt, immunopedia, nudgesDone } = data;
  return JSON.stringify({
    version: format.version,
    memory: progress.memory,
    adaptations: progress.adaptations,
    bestWave: progress.bestWave,
    runsCompleted: progress.runsCompleted,
    bossesDefeated: progress.bossesDefeated,
    bestMemoryPerMinute: progress.bestMemoryPerMinute,
    language,
    collapsedPanelSections,
    floatingWindows,
    audio,
    numberNotation,
    lastSeenAt,
    immunopedia,
    nudgesDone,
  });
}

/**
 * Result of reading an exported save. `newerVersion`: a save from a newer build
 * of the game; `invalid`: anything else that is not a readable save.
 */
export type ImportResult =
  | { readonly ok: true; readonly data: SaveData }
  | { readonly ok: false; readonly reason: 'invalid' | 'newerVersion' };

/**
 * Reads text pasted by the player as an exported save, through the same
 * version check, migrations and validation as loading. Whitespace and line
 * breaks are ignored. Never throws.
 */
export function parseImport(text: string, format: SaveFormat = currentSaveFormat): ImportResult {
  const json = decodeBase64(text.replace(/\s+/g, ''));
  if (json === null) return { ok: false, reason: 'invalid' };
  const parsed = parseSave(json, format);
  return parsed.ok ? { ok: true, data: parsed.data } : { ok: false, reason: parsed.reason };
}

function encodeBase64(text: string): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** Null if the text is not base64 of UTF-8 text. */
function decodeBase64(base64: string): string | null {
  try {
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

type ParseResult =
  | { readonly ok: true; readonly data: SaveData; readonly migrated: boolean }
  | { readonly ok: false; readonly reason: 'invalid' | 'newerVersion' };

const invalid = { ok: false, reason: 'invalid' } as const;

function parseSave(raw: string, format: SaveFormat): ParseResult {
  let save: unknown;
  try {
    save = JSON.parse(raw);
  } catch {
    return invalid;
  }
  if (!isRecord(save) || !Number.isInteger(save['version'])) return invalid;
  const savedVersion = save['version'] as number;
  if (savedVersion > format.version) return { ok: false, reason: 'newerVersion' };

  for (let version = savedVersion; version < format.version; version++) {
    const migration = format.migrations[version];
    if (!migration) return invalid;
    try {
      save = migration(save as Record<string, unknown>);
    } catch {
      return invalid;
    }
    if (!isRecord(save)) return invalid;
  }

  const data = validate(save as Record<string, unknown>);
  return data ? { ok: true, data, migrated: savedVersion < format.version } : invalid;
}

/**
 * Checks the current-version shape. An unreadable last seen time is forgotten
 * (no Offline Gain this time) rather than discarding progress. Adaptations missing from the save start at
 * 0; unknown ones are dropped. A missing or unreadable UI preference falls back
 * to its default rather than discarding progress, and unknown panel sections
 * or windows (e.g. the removed `resistanceAndDamage` section) are dropped. The unreleased
 * `immuneCellsCollapsed` field that preceded `collapsedPanelSections` is
 * ignored, so its auto-saved value cannot override the new defaults.
 */
function validate(save: Record<string, unknown>): SaveData | null {
  const { memory, bestWave, runsCompleted, bossesDefeated, bestMemoryPerMinute, adaptations, language, collapsedPanelSections, floatingWindows, audio, numberNotation, lastSeenAt, immunopedia, nudgesDone } = save;
  if (!isFiniteNonNegative(memory)) return null;
  if (!isFiniteNonNegative(bestMemoryPerMinute)) return null;
  if (!isWholeNumber(bestWave)) return null;
  if (!isWholeNumber(runsCompleted)) return null;
  if (!isWholeNumber(bossesDefeated)) return null;
  if (!isRecord(adaptations)) return null;
  if (language !== null && language !== undefined && language !== 'en' && language !== 'cs') return null;

  const levels: Record<AdaptationId, number> = { ...noAdaptations };
  for (const id of adaptationIds) {
    const level = adaptations[id];
    if (level === undefined) continue;
    if (!isWholeNumber(level)) return null;
    levels[id] = level;
  }
  return {
    progress: { memory, bestWave, runsCompleted, bossesDefeated, bestMemoryPerMinute, adaptations: levels as AdaptationLevels },
    language: language ?? null,
    collapsedPanelSections: readCollapsedPanelSections(collapsedPanelSections),
    floatingWindows: readFloatingWindows(floatingWindows),
    audio: readAudioSettings(audio),
    numberNotation: numberNotation === 'scientific' ? 'scientific' : 'suffix',
    lastSeenAt: typeof lastSeenAt === 'number' && Number.isFinite(lastSeenAt) ? lastSeenAt : null,
    immunopedia: readImmunopedia(immunopedia, { adaptations: levels as AdaptationLevels, bestWave, runsCompleted, bossesDefeated }),
    nudgesDone: readNudgesDone(nudgesDone, runsCompleted),
  };
}

/**
 * The Immunopedia progress as saved, unknown Entries dropped (and unread ones
 * never discovered). Missing (a version 4 save) or unreadable: the Entries the
 * progress shows the player has met, all read, so they are not swamped with
 * unread badges and no progress is discarded.
 */
function readImmunopedia(saved: unknown, past: Parameters<typeof entriesFromPastProgress>[1]): ImmunopediaProgress {
  if (!isRecord(saved) || !Array.isArray(saved['discovered']) || !Array.isArray(saved['unread'])) {
    return { discovered: entriesFromPastProgress(gameConfig, past), unread: [] };
  }
  const discovered = entryIds.filter((id) => (saved['discovered'] as unknown[]).includes(id));
  const unread = discovered.filter((id) => (saved['unread'] as unknown[]).includes(id));
  return { discovered, unread };
}

/**
 * The Nudges done as saved, in Nudge order, unknown ones dropped. Missing or
 * unreadable: rebuilt from the Runs completed as for a save from before them.
 */
function readNudgesDone(saved: unknown, runsCompleted: number): readonly NudgeId[] {
  if (!Array.isArray(saved)) return nudgesDoneFromPastProgress(runsCompleted);
  return nudgeIds.filter((id) => saved.includes(id));
}

/** Each audio setting as saved, or its default if missing or unreadable. */
function readAudioSettings(saved: unknown): AudioSettings {
  if (!isRecord(saved)) return defaultAudioSettings;
  const { muted, volume } = saved;
  return {
    muted: typeof muted === 'boolean' ? muted : defaultAudioSettings.muted,
    volume: typeof volume === 'number' && volume >= 0 && volume <= 1 ? volume : defaultAudioSettings.volume,
  };
}

function readCollapsedPanelSections(saved: unknown): CollapsedPanelSections {
  const sections: Record<PanelSectionId, boolean> = { ...defaultCollapsedPanelSections };
  if (!isRecord(saved)) return sections;
  for (const id of panelSectionIds) {
    const collapsed = saved[id];
    if (typeof collapsed === 'boolean') sections[id] = collapsed;
  }
  return sections;
}

/** Each known window as saved, or its default if missing or unreadable. */
function readFloatingWindows(saved: unknown): FloatingWindows {
  const windows: Record<FloatingWindowId, FloatingWindowState> = { ...defaultFloatingWindows };
  if (!isRecord(saved)) return windows;
  for (const id of floatingWindowIds) {
    // A save from before windows could be hidden shows them.
    const entry = isRecord(saved[id]) ? { visible: true, ...saved[id] } : null;
    if (isFloatingWindowState(entry)) {
      windows[id] = { corner: entry.corner, offsetX: entry.offsetX, offsetY: entry.offsetY, collapsed: entry.collapsed, visible: entry.visible };
    }
  }
  return windows;
}

function isFloatingWindowState(value: unknown): value is FloatingWindowState {
  if (!isRecord(value)) return false;
  const { corner, offsetX, offsetY, collapsed, visible } = value;
  return (
    windowCorners.includes(corner as WindowCorner) &&
    isOffset(offsetX) &&
    isOffset(offsetY) &&
    typeof collapsed === 'boolean' &&
    typeof visible === 'boolean'
  );
}

const isOffset = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isFiniteNonNegative = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

const isWholeNumber = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;

/**
 * localStorage, looked up on every call: in some browsers merely touching
 * `localStorage` throws (storage disabled), which `SaveStore` then handles.
 */
export const browserStorage: KeyValueStorage = {
  getItem: (key) => globalThis.localStorage.getItem(key),
  setItem: (key, value) => globalThis.localStorage.setItem(key, value),
};
