/** Waits between attempts to start the renderer: a tablet may refuse WebGL for a moment (e.g. right after launch). */
export const RETRY_DELAYS_MS: readonly number[] = [300, 1000, 2500];

interface HostedRenderer {
  destroy(): void;
}

export interface BattlefieldHost {
  /** Starts over after a reported problem. */
  retry(): void;
  destroy(): void;
}

/**
 * Keeps a battlefield renderer alive: the Run goes on without one, so a failed
 * start would leave the player with an empty battlefield. A failed start is
 * retried, a renderer whose graphics were lost (`onLost`) is replaced by a new
 * one, and only when the retries run out is the player told.
 */
export function hostBattlefield(
  create: (onLost: () => void) => Promise<HostedRenderer>,
  /** The error once the retries ran out; null when the battlefield is drawn. */
  onProblem: (problem: string | null) => void,
): BattlefieldHost {
  /** Raised by every start and by `destroy`; whatever belongs to an older one is ignored. */
  let generation = 0;
  let current: HostedRenderer | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const stop = () => {
    generation++;
    clearTimeout(timer);
    const renderer = current;
    current = null;
    renderer?.destroy();
  };

  const start = async (attempt: number): Promise<void> => {
    stop();
    const mine = generation;
    try {
      const renderer = await create(() => {
        if (mine === generation) void start(0);
      });
      if (mine !== generation) {
        renderer.destroy();
        return;
      }
      current = renderer;
      onProblem(null);
    } catch (error) {
      if (mine !== generation) return;
      console.warn('Antigen: the battlefield could not be drawn.', error);
      const delay = RETRY_DELAYS_MS[attempt];
      if (delay === undefined) onProblem(error instanceof Error ? error.message : String(error));
      else timer = setTimeout(() => void start(attempt + 1), delay);
    }
  };

  void start(0);
  return { retry: () => void start(0), destroy: stop };
}
