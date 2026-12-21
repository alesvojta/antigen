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

  streptococcus: 0xb58be0,
  streptococcusMembrane: 0xd9c2f2,
  /** Tint applied to a damaged Pathogen at zero HP (lerped by missing HP). */
  pathogenDamaged: 0xff9a8a,

  /** Neutral damage projectiles from the Lymph Node. */
  projectileNeutral: 0xe8f4ff,
  projectileGlow: 0x8fb8de,
} as const;
