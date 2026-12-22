export const colors = {
  ink: '#15131F',
  soft: '#5C5870',
  paper: '#FFFFFF',
  line: 'rgba(21, 19, 31, 0.12)',
  problem: '#A3262B',
};

/** Unbounded (wide and round) for the name, titles and headings; Manrope for everything else. */
export const fonts = {
  regular: 'Manrope_400Regular',
  medium: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  heavy: 'Unbounded_700Bold',
  display: 'Unbounded_800ExtraBold',
};

/**
 * Each song gets one palette, picked from its id. `top` and `bottom` paint the screen,
 * `a`, `b` and `glow` paint the cover, `motif` draws on it, `accent` is for text and controls.
 */
export const palettes = [
  { top: '#F1ECFF', bottom: '#D9CEFF', a: '#5B3FD6', b: '#C04FD8', glow: '#FFB65C', motif: '#FFF3D6', accent: '#2A1A80' },
  { top: '#FFF0E8', bottom: '#FFD2C0', a: '#F0532E', b: '#FF9A3D', glow: '#FFE27A', motif: '#2B2F8F', accent: '#80260F' },
  { top: '#E6FBF3', bottom: '#BDEEDC', a: '#0C7A68', b: '#2BB592', glow: '#F7E36A', motif: '#08362E', accent: '#07473C' },
  { top: '#FFEAF2', bottom: '#FFC7DD', a: '#D22F72', b: '#FF7FA8', glow: '#9BE3FF', motif: '#FFF0F6', accent: '#7A1640' },
  { top: '#E8F1FF', bottom: '#C6DCFF', a: '#1E5BC6', b: '#3FA3F0', glow: '#FF8A5C', motif: '#0B2350', accent: '#123E80' },
  { top: '#FFF7DC', bottom: '#FFE69A', a: '#E09A0C', b: '#F2C230', glow: '#FF6F59', motif: '#4A2470', accent: '#5E3F00' },
  { top: '#EFF3EA', bottom: '#D2E0C4', a: '#35552B', b: '#7FA05B', glow: '#F3D3A0', motif: '#F7F1E0', accent: '#24401C' },
  { top: '#F2EDF7', bottom: '#DCCFEA', a: '#1F1B3A', b: '#55407E', glow: '#FF5D8F', motif: '#F2D9FF', accent: '#2C2150' },
];

export type Palette = (typeof palettes)[number];

export function hash(text: string): number {
  let value = 7;
  for (const char of text) value = (value * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return value;
}

export const paletteFor = (songId: string): Palette => palettes[hash(songId) % palettes.length];

/** A repeatable random sequence from a seed, so a cover draws the same every time. */
export function seeded(seed: number): () => number {
  let state = seed || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
