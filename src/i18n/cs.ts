import type { Dictionary } from './types';

/** Czech dictionary. Typed as `Dictionary`, so missing or extra keys fail the build. */
export const cs: Dictionary = {
  game: {
    title: 'Antigen',
  },
  hud: {
    wave: 'Vlna {wave}',
    waveLabel: 'Vlna',
    atp: 'ATP',
    lymphNodeHp: 'Uzlina',
    hpValue: '{hp} / {maxHp} HP',
    elapsed: 'Čas',
    clock: '{minutes}:{seconds}',
    pathogenCount: {
      one: '{count} patogen',
      few: '{count} patogeny',
      many: '{count} patogenu',
      other: '{count} patogenů',
    },
  },
  controls: {
    pause: 'Pauza',
    resume: 'Pokračovat',
    speed: '{speed}×',
    speedLabel: 'Rychlost',
    pauseHint: 'Mezerník',
    paused: 'Pozastaveno',
    retreat: 'Ústup',
    language: 'Jazyk',
  },
  runUpgrades: {
    title: 'Vylepšení',
    level: 'Úr. {level}',
    maxLevel: 'Max.',
    cost: '{cost} ATP',
    names: {
      damage: 'Poškození',
      attackSpeed: 'Rychlost útoku',
      range: 'Dosah',
      maxHp: 'Maximální HP',
      regeneration: 'Regenerace',
      atpGain: 'Zisk ATP',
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
      collapse: 'Kolaps',
      retreat: 'Ústup',
    },
    description: {
      collapse: 'Uzlina padla.',
      retreat: 'Run byl ukončen ústupem.',
    },
    waveReached: 'Dosažená vlna',
    pathogensDestroyed: {
      one: 'Zničen {count} patogen',
      few: 'Zničeny {count} patogeny',
      many: 'Zničeno {count} patogenu',
      other: 'Zničeno {count} patogenů',
    },
    duration: 'Délka',
    newRun: 'Nový run',
  },
};
