import type { Run } from '../sim';
import { defaultFloatingWindows, floatingWindowIds, type FloatingWindowId, type FloatingWindows } from '../save';

/** The damage overview appears only in Runs with Mutation (docs/design/progressive-reveal.md): only then does the comparison decide anything. */
export function damageWindowAvailable(run: Pick<Run, 'mutationEnabled'>): boolean {
  return run.mutationEnabled;
}

/** The floating windows the settings offer to show or hide: only those the player already has (progressive reveal). */
export function availableFloatingWindows(run: Pick<Run, 'mutationEnabled'>): readonly FloatingWindowId[] {
  return damageWindowAvailable(run) ? ['pathogenLegend', 'damage'] : ['pathogenLegend'];
}

/** Every floating window back at its default place; collapsed and hidden ones stay so. */
export function resetWindowPlacements(windows: FloatingWindows): FloatingWindows {
  const reset = (id: FloatingWindowId) => {
    const { corner, offsetX, offsetY } = defaultFloatingWindows[id];
    return { ...windows[id], corner, offsetX, offsetY };
  };
  return { damage: reset('damage'), pathogenLegend: reset('pathogenLegend') };
}

/** Whether any floating window is away from its default place, so resetting would do something. */
export function anyWindowMoved(windows: FloatingWindows): boolean {
  return floatingWindowIds.some((id) => {
    const { corner, offsetX, offsetY } = defaultFloatingWindows[id];
    const current = windows[id];
    return current.corner !== corner || current.offsetX !== offsetX || current.offsetY !== offsetY;
  });
}
