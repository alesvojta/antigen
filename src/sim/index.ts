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
export type { DamageType } from './damage';
export { simulateRun, type Strategy } from './headless';
