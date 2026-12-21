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
  /** Neutrophil: pale pink cytoplasm, purple segmented nucleus, fine lilac granules (Giemsa-like stain). */
  neutrophil: 0xe7b9cb,
  neutrophilMembrane: 0xf6dfe8,
  neutrophilNucleus: 0x7d5aa6,
  neutrophilGranule: 0xcaa3df,
  /** Oxidative burst: an expanding ring the size of the splash radius. */
  oxidativeBurst: 0xa8e6d6,
  /** Fine net of strands over a slowed Pathogen (a shape, not just a tint). */
  slowNet: 0xd8eef5,
  /** B Cell (a lymphocyte): a thin rim of pale blue cytoplasm around a large, dark violet nucleus. */
  bCell: 0x9fd0e0,
  bCellMembrane: 0xd4eef6,
  bCellNucleus: 0x4f3f8f,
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
  /** Tint applied to a damaged Pathogen at zero HP (lerped by missing HP). */
  pathogenDamaged: 0xff9a8a,

  /** Neutral damage projectiles from the Lymph Node. */
  projectileNeutral: 0xe8f4ff,
  projectileGlow: 0x8fb8de,
} as const;
