// Public entry point of the deterministic simulation (ADR 0001).
// Pure TypeScript only: no pixi.js, preact, DOM, Math.random or wall-clock time.
export {
  advanceRun,
  createRun,
  purchaseRunUpgrade,
  retreat,
  runUpgradeStat,
  type LymphNode,
  type Pathogen,
  type Projectile,
  type PurchaseResult,
  type Run,
  type RunEndReason,
  type RunEndSummary,
  type RunUpgradeState,
} from './run';
export {
  adaptationCost,
  adaptationEffect,
  maxGameSpeed,
  memoryPayout,
  newMetaProgress,
  noAdaptations,
  purchaseAdaptation,
  recordRunEnd,
  runModifiers,
  type AdaptationLevels,
  type AdaptationPurchaseResult,
  type MetaProgress,
  type RunEndRecord,
  type RunModifiers,
} from './metaProgress';
export type { DamageType } from './damage';
export {
  greedyStrategy,
  simulateMetaProgression,
  simulateRun,
  spendMemoryGreedily,
  type MetaProgressionRun,
  type Strategy,
} from './headless';
