import { describe, expect, it, vi } from 'vitest';
import { resumeStoppedAudio, unlockAudioOnGesture } from './unlock';

describe('unlockAudioOnGesture', () => {
  it.each(['pointerup', 'touchend', 'click', 'keydown'])('unlocks on %s, again on every gesture', (type) => {
    const target = new EventTarget();
    const unlock = vi.fn();
    unlockAudioOnGesture({ unlock }, target);
    target.dispatchEvent(new Event(type));
    target.dispatchEvent(new Event(type));
    expect(unlock).toHaveBeenCalledTimes(2);
  });

  it('does not try when a finger only touches down: iOS does not allow sound yet', () => {
    const target = new EventTarget();
    const unlock = vi.fn();
    unlockAudioOnGesture({ unlock }, target);
    target.dispatchEvent(new Event('pointerdown'));
    target.dispatchEvent(new Event('touchstart'));
    expect(unlock).not.toHaveBeenCalled();
  });
});

describe('resumeStoppedAudio', () => {
  it.each([
    ['suspended', 1],
    ['interrupted', 1],
    ['running', 0],
    ['closed', 0],
  ])('%s: %i resume calls', (state, calls) => {
    const resume = vi.fn(() => Promise.resolve());
    resumeStoppedAudio({ state, resume });
    expect(resume).toHaveBeenCalledTimes(calls);
  });

  it('survives a refused resume; the next gesture tries again', async () => {
    const resume = vi.fn(() => Promise.reject(new Error('refused')));
    resumeStoppedAudio({ state: 'suspended', resume });
    resumeStoppedAudio({ state: 'suspended', resume });
    await Promise.resolve();
    expect(resume).toHaveBeenCalledTimes(2);
  });
});
