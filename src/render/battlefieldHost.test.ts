import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { hostBattlefield, RETRY_DELAYS_MS } from './battlefieldHost';

const settle = () => vi.advanceTimersByTimeAsync(0);
const waitAllRetries = () => vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS.reduce((sum, delay) => sum + delay, 0));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('hostBattlefield', () => {
  it('starts one renderer and reports no problem', async () => {
    const create = vi.fn(async () => ({ destroy: vi.fn() }));
    const onProblem = vi.fn();
    hostBattlefield(create, onProblem);
    await waitAllRetries();
    expect(create).toHaveBeenCalledTimes(1);
    expect(onProblem.mock.calls).toEqual([[null]]);
  });

  it('tries again when the start fails, without bothering the player', async () => {
    const create = vi.fn(async () => ({ destroy: vi.fn() }));
    create.mockRejectedValueOnce(new Error('no WebGL'));
    const onProblem = vi.fn();
    hostBattlefield(create, onProblem);
    await waitAllRetries();
    expect(create).toHaveBeenCalledTimes(2);
    expect(onProblem.mock.calls).toEqual([[null]]);
  });

  it('reports the problem once the retries run out; the player can try again', async () => {
    const create = vi.fn(async (): Promise<{ destroy(): void }> => { throw new Error('no WebGL'); });
    const onProblem = vi.fn();
    const host = hostBattlefield(create, onProblem);
    await waitAllRetries();
    expect(create).toHaveBeenCalledTimes(1 + RETRY_DELAYS_MS.length);
    expect(onProblem.mock.calls).toEqual([['no WebGL']]);

    create.mockResolvedValueOnce({ destroy: vi.fn() });
    host.retry();
    await settle();
    expect(onProblem).toHaveBeenLastCalledWith(null);
  });

  it('replaces a renderer whose graphics were lost, once per loss', async () => {
    const renderers: { destroy: ReturnType<typeof vi.fn>; lose: () => void }[] = [];
    hostBattlefield(async (onLost) => {
      const renderer = { destroy: vi.fn(), lose: onLost };
      renderers.push(renderer);
      return renderer;
    }, vi.fn());
    await settle();
    renderers[0]!.lose();
    renderers[0]!.lose();
    await settle();
    expect(renderers).toHaveLength(2);
    expect(renderers[0]!.destroy).toHaveBeenCalledTimes(1);
    expect(renderers[1]!.destroy).not.toHaveBeenCalled();
  });

  it('destroys a renderer that finishes starting after the host is gone, and stops retrying', async () => {
    const renderer = { destroy: vi.fn() };
    const late = hostBattlefield(async () => renderer, vi.fn());
    late.destroy();
    await settle();
    expect(renderer.destroy).toHaveBeenCalledTimes(1);

    const create = vi.fn(async (): Promise<{ destroy(): void }> => { throw new Error('no WebGL'); });
    const failing = hostBattlefield(create, vi.fn());
    await settle();
    failing.destroy();
    await waitAllRetries();
    expect(create).toHaveBeenCalledTimes(1);
  });
});
