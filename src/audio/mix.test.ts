import { describe, expect, it } from 'vitest';
import { audioCueIds } from './cues';
import { AmbienceDucking, AUDIO_MIX, audioGroups, cueGroup, ducksAmbience, SwarmThinning, swarmThinningDb } from './mix';

describe('cueGroup', () => {
  it('puts every cue in a group with a level', () => {
    for (const cue of audioCueIds) {
      expect(audioGroups).toContain(cueGroup[cue]);
      expect(AUDIO_MIX[cueGroup[cue]]).toBeGreaterThan(0);
    }
  });

  it('follows the hierarchy in docs/design/audio.md (M5-4: mix)', () => {
    const members = (group: string) => audioCueIds.filter((cue) => cueGroup[cue] === group).sort();
    expect(members('critical')).toEqual(['bossDefeated', 'bossWave', 'collapse']);
    expect(members('major')).toEqual(['differentiation', 'feverCast', 'inflammationCast', 'milestoneReached', 'mutation', 'vaccinationCast']);
    expect(members('action')).toEqual(['apoptosis', 'immuneCellPlaced', 'levelPurchased']);
    expect(members('swarm')).toEqual(['pathogenDestroyed']);
  });
});

describe('ducksAmbience', () => {
  it('is the critical cues and the Ability casts only', () => {
    expect(audioCueIds.filter(ducksAmbience).sort()).toEqual(['bossDefeated', 'bossWave', 'collapse', 'feverCast', 'inflammationCast', 'vaccinationCast']);
  });
});

describe('swarmThinningDb', () => {
  it('leaves a lone Pathogen alone and thins a dense swarm to about −9 dB', () => {
    expect(swarmThinningDb(1)).toBe(0);
    expect(swarmThinningDb(8)).toBeCloseTo(-9);
    expect(swarmThinningDb(30)).toBeCloseTo(-9);
  });

  it('falls 3 dB per doubling in between, so the swarm keeps about the same power', () => {
    expect(swarmThinningDb(2)).toBeCloseTo(-3);
    expect(swarmThinningDb(4)).toBeCloseTo(-6);
    expect(swarmThinningDb(3)).toBeLessThan(swarmThinningDb(2));
    expect(swarmThinningDb(3)).toBeGreaterThan(swarmThinningDb(4));
  });
});

describe('SwarmThinning', () => {
  const db = (gain: number) => 20 * Math.log10(gain);

  it('counts the plays of the last half second, this one included', () => {
    const thinning = new SwarmThinning();
    expect(thinning.play(10)).toBe(1);
    expect(db(thinning.play(10.1))).toBeCloseTo(-3);
    thinning.play(10.2);
    expect(db(thinning.play(10.3))).toBeCloseTo(-6);
  });

  it('recovers once the swarm thins out', () => {
    const thinning = new SwarmThinning();
    for (let i = 0; i < 20; i++) thinning.play(i * 0.05); // 20 per second
    expect(db(thinning.play(1))).toBeCloseTo(-9);
    expect(db(thinning.play(1.35))).toBeCloseTo(-6);
    expect(thinning.play(3)).toBe(1);
  });
});

describe('AmbienceDucking', () => {
  it('holds the duck for the cue and releases at its end', () => {
    expect(new AmbienceDucking().duck(10, 2.8)).toEqual({ releaseAt: 12.8 });
  });

  it('does not add up overlaps: the longest hold wins', () => {
    const ducking = new AmbienceDucking();
    ducking.duck(10, 2.8);
    expect(ducking.duck(11, 1.2)).toBeNull();
    expect(ducking.duck(12, 1.5)).toEqual({ releaseAt: 13.5 });
  });

  it('ducks afresh once released', () => {
    const ducking = new AmbienceDucking();
    ducking.duck(10, 1.5);
    expect(ducking.duck(20, 1.2)).toEqual({ releaseAt: 21.2 });
  });
});
