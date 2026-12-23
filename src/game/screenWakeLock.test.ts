import { describe, expect, it, vi } from 'vitest';
import { createScreenWakeLock, type WakeLockHandle } from './screenWakeLock';

function fakeHandle() {
  const handle = { released: false, release: vi.fn(async () => void (handle.released = true)) };
  return handle satisfies WakeLockHandle;
}
const settle = () => new Promise<void>((resolve) => setTimeout(resolve));

describe('screen wake lock', () => {
  it('holds one lock while wanted and releases it after', async () => {
    const handle = fakeHandle();
    const request = vi.fn(async () => handle);
    const lock = createScreenWakeLock(request);
    lock.setWanted(true);
    lock.setWanted(true);
    lock.retry();
    await settle();
    lock.retry();
    expect(request).toHaveBeenCalledTimes(1);
    lock.setWanted(false);
    expect(handle.release).toHaveBeenCalledTimes(1);
  });

  it('asks again on retry after the browser dropped the lock or refused it, but only while wanted', async () => {
    const handles = [fakeHandle(), fakeHandle()];
    const request = vi.fn<() => Promise<WakeLockHandle>>().mockRejectedValueOnce(new Error('NotAllowedError'));
    for (const handle of handles) request.mockResolvedValueOnce(handle);
    const lock = createScreenWakeLock(request);
    lock.setWanted(true);
    await settle();
    lock.retry();
    await settle();
    expect(request).toHaveBeenCalledTimes(2);
    handles[0]!.released = true;
    lock.retry();
    await settle();
    expect(request).toHaveBeenCalledTimes(3);
    lock.setWanted(false);
    lock.retry();
    await settle();
    expect(request).toHaveBeenCalledTimes(3);
  });

  it('releases a lock that arrives after it is no longer wanted', async () => {
    const handle = fakeHandle();
    const lock = createScreenWakeLock(async () => handle);
    lock.setWanted(true);
    lock.setWanted(false);
    await settle();
    expect(handle.release).toHaveBeenCalledTimes(1);
  });
});
