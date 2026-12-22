import Svg, { Circle, Path } from 'react-native-svg';

import type { Palette } from '@/lib/theme';

// One point of the compass, aimed up; the other three are the same shape turned.
const POINT = 'M50 4 L64 26 C66 31 59 37 50 37 C41 37 34 31 36 26 Z';

/**
 * The 4wen mark: a compass of the four ways you can swipe, around a play button.
 * It takes the current song's colours, so it changes with the background.
 */
export function Logo({ size, palette }: { size: number; palette: Palette }) {
  const points = [
    { angle: 0, fill: palette.accent, opacity: 1 },
    { angle: 90, fill: palette.glow, opacity: 1 },
    { angle: 180, fill: palette.accent, opacity: 0.55 },
    { angle: 270, fill: palette.glow, opacity: 0.6 },
  ];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="4wen logo">
      {points.map(({ angle, fill, opacity }) => (
        <Path key={angle} d={POINT} fill={fill} opacity={opacity} transform={`rotate(${angle} 50 50)`} />
      ))}
      <Circle cx={50} cy={50} r={12} fill="#FFFFFF" />
      <Path d="M46 43.5 L57 50 L46 56.5 Z" fill={palette.accent} />
    </Svg>
  );
}
