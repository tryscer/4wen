import { useId } from 'react';
import Svg, { Circle, Defs, G, Mask, Path, Rect } from 'react-native-svg';

import type { Palette } from '@/lib/theme';

// Four notches cut into the record's edge, one for each way you can swipe.
const NOTCHES = 'M50 -2 L60 14 H40 Z M50 102 L60 86 H40 Z M-2 50 L14 40 V60 Z M102 50 L86 40 V60 Z';

/** The 4wen mark: a record with four notches at its edge. It takes the current song's colours. */
export function Logo({ size, palette }: { size: number; palette: Palette }) {
  const id = `notches-${useId().replace(/:/g, '')}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="4wen logo">
      <Defs>
        <Mask id={id}>
          <Rect width="100" height="100" fill="#fff" />
          <Path d={NOTCHES} fill="#000" />
        </Mask>
      </Defs>
      <G mask={`url(#${id})`}>
        <Circle cx={50} cy={50} r={46} fill={palette.accent} />
        <Circle cx={50} cy={50} r={33} fill="none" stroke="#fff" strokeOpacity={0.25} strokeWidth={2} />
        <Circle cx={50} cy={50} r={24} fill="none" stroke="#fff" strokeOpacity={0.25} strokeWidth={2} />
      </G>
      <Circle cx={50} cy={50} r={14} fill={palette.glow} />
      <Circle cx={50} cy={50} r={3.5} fill={palette.accent} />
    </Svg>
  );
}
