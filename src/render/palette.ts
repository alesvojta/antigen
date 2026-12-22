// Rendering colours. Visual only — not balancing data, so it lives with the renderer.
// Stylised microscopy: dark slide, translucent organic shapes, soft stain-like hues.
export const palette = {
  slideBackground: 0x10141c,
  /** Darkening towards the edges of the field of view. */
  vignette: 0x05070b,
  /** Faint debris specks and the edge of the field of view. */
  slideDebris: 0x6c7a8f,
  fieldEdge: 0x2a3446,

  lymphNode: 0x8fb8de,
  lymphNodeMembrane: 0xc4dcf2,
  lymphNodeNucleus: 0x5d86b3,
  lymphNodeRange: 0x8fb8de,
  /** Lymph Node HP ring: healthy → critical. */
  hpHealthy: 0x7fd6a4,
  hpCritical: 0xe0605a,
  hpTrack: 0x1e2633,
  /** Tissue Repair: soft "+" particles and a rim pulse on the Lymph Node. */
  tissueRepair: 0x9ee6b8,

  /**
   * Slot Site motifs, faint under every Slot (apart from the Damage Type and Immune Cell colours):
   * a muted red Blood Vessel, a milky pale yellow Lymph Duct with paler valves, dusty lavender dots of a Lymphoid Follicle.
   */
  bloodVessel: 0xb04a52,
  lymphDuct: 0xf0d98a,
  lymphDuctValve: 0xf8ecc0,
  lymphoidFollicle: 0xa99cc9,
  /** Slot markers (empty and locked) and the selected Slot. */
  slotMarker: 0x8fb8de,
  slotSelected: 0xe3b77f,
  /** Macrophage: pale, granular, warm-stained cytoplasm. */
  macrophage: 0xd9a86c,
  macrophageMembrane: 0xf2d6ae,
  macrophageNucleus: 0x9c6a3c,
  lysosome: 0xf7e3c4,
  /** Digestion: the phagosome holding an engulfed Pathogen. */
  phagosome: 0x4a3358,
  /** Ripple where a Pathogen was engulfed. */
  engulf: 0xf2d6ae,
  immuneCellRange: 0xe3b77f,
  /** M1 Macrophage: a warmer, redder stain than the Macrophage. */
  m1Macrophage: 0xe08f5e,
  m1MacrophageMembrane: 0xf6c9a4,
  /** M2 Macrophage: a calmer, cooler sage stain. */
  m2Macrophage: 0xb3bf98,
  m2MacrophageMembrane: 0xdde6c8,
  /** A Differentiation choice is open: diamond badge (same as the UI marker) and the brief ring when it opens. */
  differentiationAvailable: 0xf0d27a,
  /** Neutrophil: pale pink cytoplasm, purple segmented nucleus, fine lilac granules (Giemsa-like stain). */
  neutrophil: 0xe7b9cb,
  neutrophilMembrane: 0xf6dfe8,
  neutrophilNucleus: 0x7d5aa6,
  neutrophilGranule: 0xcaa3df,
  /** Degranulating Neutrophil: more, brighter granules. */
  degranulationGranule: 0xf3c8ff,
  /** NETs: pale lilac chromatin fibres, trailing from a NETotic Neutrophil and laid as a mesh on the battlefield. */
  netFibre: 0xe6d2f5,
  /** The Level number lit up in the selected Immune Cell (gold `differentiationAvailable` when a Differentiation is available). */
  levelMark: 0x9ee6b8,
  /** Dark outline under every status mark over a Pathogen, so it stands out against the bodies of a swarm. */
  statusMarkHalo: 0x0a0d13,
  /** Degranulation on a Pathogen: small droplets just off its rim. */
  degranulation: 0xf29ad0,
  /** Oxidative burst: an expanding ring the size of the splash radius. */
  oxidativeBurst: 0xa8e6d6,
  /** Slow on a Pathogen: a knotted ring of net strand around its rim (a shape, not just a tint). */
  slowNet: 0xd8eef5,
  /** B Cell (a lymphocyte): a thin rim of pale blue cytoplasm around a large, dark violet nucleus. */
  bCell: 0x9fd0e0,
  bCellMembrane: 0xd4eef6,
  bCellNucleus: 0x4f3f8f,
  /** Plasma Cell: more cytoplasm, a pale halo (Golgi) beside the eccentric nucleus. */
  plasmaCell: 0x8fc0e8,
  plasmaCellHalo: 0xe4f2fb,
  /** Memory B Cell: small and dense. */
  memoryBCell: 0x7fb4cc,
  memoryBCellChromatin: 0x2c2160,
  /**
   * Dendritic Cell: warm amber, apart from the Damage Type colours; also its
   * Antigen Presentation (links to boosted Immune Cells, reach, placement preview).
   */
  dendriticCell: 0xe8a23a,
  dendriticCellMembrane: 0xf7d79a,
  dendriticCellNucleus: 0x8a5a1c,
  /** Interferon: fine pale dots drifting off a Plasmacytoid Dendritic Cell. */
  interferon: 0xfbe9c0,
  /** Antibodies: Y-shaped projectiles, and the small Ys stuck on the rim of an Opsonized Pathogen. */
  antibody: 0xf2c46b,

  streptococcus: 0xb58be0,
  streptococcusMembrane: 0xd9c2f2,
  /** Influenza: rose virions with a fringe of surface spikes. */
  influenza: 0xe58fa8,
  influenzaSpike: 0xf5c6d3,
  /** Candida and its Spores: straw-coloured budding yeast. */
  candida: 0xcfc27a,
  candidaMembrane: 0xf0e6b4,
  candidaNucleus: 0x8f8448,
  /** Schistosoma (the boss): muted pinkish beige, apart from the Damage Type colours. */
  schistosoma: 0xcfae9c,
  schistosomaMembrane: 0xf0ddd0,
  schistosomaSucker: 0x8f665a,
  /** The renewing surface (tegument) pulsing over a regenerating Schistosoma. */
  schistosomaSurface: 0xfff1e8,
  /** Pathogen HP bar (boss and regular Pathogens alike): red. */
  bossHp: 0xd9534f,
  /** Paler stretch spreading from the end of the boss HP bar while the boss regenerates. */
  bossHpRegeneration: 0xf2a49f,
  /** Tint applied to a damaged Pathogen at zero HP (lerped by missing HP). */
  pathogenDamaged: 0xff9a8a,

  /** Fever: a warm amber tone (amber, not orange-red, so it stays apart from Inflammation under deuteranopia) creeping in from the edges of the battlefield while it lasts. */
  fever: 0xf9b04e,
  /** Inflammation: a reddish pulsing glow around the Lymph Node and the occupied Slots. */
  inflammation: 0xff5a4f,

  /** Neutral damage projectiles from the Lymph Node. */
  projectileNeutral: 0xe8f4ff,
  projectileGlow: 0x8fb8de,
} as const;
