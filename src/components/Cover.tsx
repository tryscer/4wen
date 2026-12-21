import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { hash, paletteFor, seeded } from '@/lib/theme';

const MOTIFS = 6;

/** A cover drawn from the song's id, since we have no rights to show the real one. */
export const Cover = memo(function Cover({ songId, size }: { songId: string; size: number }) {
  const p = paletteFor(songId);
  const seed = hash(songId + 'cover');
  const random = seeded(seed);
  const kind = seed % MOTIFS;
  const id = `c${seed}`;
  const turn = Math.round(random() * 360);
  const glowX = 25 + random() * 50;
  const glowY = 20 + random() * 45;
  const grain = Array.from({ length: 140 }, () => ({ x: random() * 100, y: random() * 100, r: 0.25 + random() * 0.35, light: random() > 0.5 }));

  return (
    <View accessible={false} style={[styles.frame, { width: size, height: size, borderRadius: size * 0.09 }]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id={`${id}bg`} x1="0" y1="0" x2="1" y2="1" gradientTransform={`rotate(${turn % 90} 0.5 0.5)`}>
            <Stop offset="0" stopColor={p.a} />
            <Stop offset="1" stopColor={p.b} />
          </LinearGradient>
          <RadialGradient id={`${id}glow`} cx={glowX} cy={glowY} r="55" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={p.glow} stopOpacity="0.95" />
            <Stop offset="0.55" stopColor={p.glow} stopOpacity="0.25" />
            <Stop offset="1" stopColor={p.glow} stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id={`${id}shade`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.55" stopColor="#000" stopOpacity="0" />
            <Stop offset="1" stopColor="#000" stopOpacity="0.28" />
          </LinearGradient>
        </Defs>
        <Rect width="100" height="100" fill={`url(#${id}bg)`} />
        <Rect width="100" height="100" fill={`url(#${id}glow)`} />
        <G opacity={0.92}>{motif(kind, p.motif, random)}</G>
        <Rect width="100" height="100" fill={`url(#${id}shade)`} />
        {grain.map((g, i) => (
          <Circle key={i} cx={g.x} cy={g.y} r={g.r} fill={g.light ? '#fff' : '#000'} opacity={0.09} />
        ))}
      </Svg>
    </View>
  );
});

function motif(kind: number, color: string, random: () => number) {
  switch (kind) {
    case 0: {
      // A setting sun cut by horizon lines.
      const cy = 52 + random() * 10;
      return (
        <>
          <Circle cx="50" cy={cy} r="24" fill={color} />
          {[0, 1, 2, 3, 4].map((i) => (
            <Rect key={`b${i}`} x="0" y={cy + 3 + i * 5.4} width="100" height={0.9 + i * 0.6} fill="#000" opacity={0.22} />
          ))}
        </>
      );
    }
    case 1: {
      // Concentric rings off to one side.
      const cx = 30 + random() * 40;
      const cy = 35 + random() * 30;
      return [36, 28, 20, 12].map((r, i) => (
        <Circle key={r} cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={i === 3 ? 6 : 2.2} opacity={0.35 + i * 0.18} />
      ));
    }
    case 2: {
      // Stacked waves.
      return [0, 1, 2, 3, 4, 5].map((i) => {
        const y = 40 + i * 9;
        const a = 5 + random() * 5;
        return (
          <Path
            key={i}
            d={`M -5 ${y} C 20 ${y - a}, 30 ${y + a}, 50 ${y} S 80 ${y - a}, 105 ${y}`}
            fill="none"
            stroke={color}
            strokeWidth={2.4}
            strokeLinecap="round"
            opacity={0.3 + i * 0.12}
          />
        );
      });
    }
    case 3: {
      // Two overlapping soft blobs.
      return (
        <>
          <Circle cx={35 + random() * 10} cy={60} r="26" fill={color} opacity={0.55} />
          <Circle cx={58 + random() * 10} cy={45} r="20" fill={color} opacity={0.85} />
        </>
      );
    }
    case 4: {
      // A dot grid that fades in from one corner.
      const dots = [];
      for (let x = 0; x < 7; x++)
        for (let y = 0; y < 7; y++) dots.push(<Circle key={`${x}-${y}`} cx={14 + x * 12} cy={14 + y * 12} r={1.2 + ((x + y) / 12) * 2.6} fill={color} opacity={0.2 + ((x + y) / 12) * 0.8} />);
      return dots;
    }
    default: {
      // Diagonal bands.
      return [0, 1, 2].map((i) => (
        <Rect key={i} x="-30" y={30 + i * 16} width="160" height={8 - i * 2} fill={color} opacity={0.8 - i * 0.22} transform={`rotate(-24 50 50)`} />
      ));
    }
  }
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden' },
});
