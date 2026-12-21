/**
 * English dictionary — the source of truth for all keys.
 * Leaves are strings with `{param}` placeholders, or plural forms
 * (an object with `other` plus any Intl.PluralRules categories).
 * Terms follow GLOSSARY.md.
 */
export const en = {
  game: {
    title: 'Antigen',
  },
  hud: {
    wave: 'Wave {wave}',
    waveLabel: 'Wave',
    atp: 'ATP',
    lymphNodeHp: 'Lymph Node',
    hpValue: '{hp} / {maxHp} HP',
    elapsed: 'Time',
    clock: '{minutes}:{seconds}',
    pathogenCount: {
      one: '{count} Pathogen',
      other: '{count} Pathogens',
    },
  },
  controls: {
    pause: 'Pause',
    resume: 'Resume',
    speed: '{speed}×',
    speedLabel: 'Speed',
    pauseHint: 'Space',
    paused: 'Paused',
    retreat: 'Retreat',
    language: 'Language',
  },
  runUpgrades: {
    title: 'Run Upgrades',
    level: 'Lv {level}',
    maxLevel: 'Max',
    cost: '{cost} ATP',
    names: {
      damage: 'Damage',
      attackSpeed: 'Attack Speed',
      range: 'Range',
      maxHp: 'Max HP',
      regeneration: 'Regeneration',
      atpGain: 'ATP Gain',
    },
    values: {
      damage: '{value}',
      attackSpeed: '{value}/s',
      range: '{value}',
      maxHp: '{value} HP',
      regeneration: '{value} HP/s',
      atpGain: '×{value}',
    },
  },
  runEnd: {
    title: {
      collapse: 'Collapse',
      retreat: 'Retreat',
    },
    description: {
      collapse: 'The Lymph Node has fallen.',
      retreat: 'You ended the Run by retreating.',
    },
    waveReached: 'Wave reached',
    pathogensDestroyed: {
      one: '{count} Pathogen destroyed',
      other: '{count} Pathogens destroyed',
    },
    duration: 'Duration',
    newRun: 'New Run',
  },
} as const;
