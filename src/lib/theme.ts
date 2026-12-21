export const colors = {
  ink: '#1D1B2E',
  soft: '#5F5C73',
  paper: '#FFFFFF',
  line: 'rgba(29, 27, 46, 0.14)',
  problem: '#A3262B',
};

/** Each song gets one palette, picked from its id, which colors its cover and the whole screen. */
export const palettes = [
  { wash: '#ECE8FB', base: '#6A55D9', shape: '#FFB84D', accent: '#2B1F73' },
  { wash: '#FDE7DF', base: '#E4572E', shape: '#2D3A8C', accent: '#7C2410' },
  { wash: '#DDF3EC', base: '#12806A', shape: '#F7D154', accent: '#0A4B3E' },
  { wash: '#FBE4EE', base: '#C93A77', shape: '#8FD3F0', accent: '#741B42' },
  { wash: '#E1EEFB', base: '#2468B2', shape: '#FF8A5C', accent: '#123E70' },
  { wash: '#FAF0CF', base: '#D79A12', shape: '#5B2A86', accent: '#634404' },
];

export type Palette = (typeof palettes)[number];

export function hash(text: string): number {
  let value = 7;
  for (const char of text) value = (value * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return value;
}

export const paletteFor = (songId: string): Palette => palettes[hash(songId) % palettes.length];
