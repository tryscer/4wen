import { memo, useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';

import { hash, seeded, type Palette } from '@/lib/theme';

/** One soft blob of colour, drifting on its own slow loop. */
function Blob({ color, size, x, y, drift, seconds, id }: { color: string; size: number; x: number; y: number; drift: number; seconds: number; id: string }) {
  const reduced = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    t.set(withRepeat(withTiming(1, { duration: seconds * 1000, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(t);
  }, [reduced, seconds, t]);
  const style = useAnimatedStyle(() => {
    const p = t.get();
    return {
      transform: [
        { translateX: Math.sin(p * Math.PI * 2) * drift },
        { translateY: Math.cos(p * Math.PI * 2) * drift * 0.7 },
        { scale: 1 + p * 0.12 },
      ],
    };
  });
  return (
    <Animated.View style={[styles.blob, { left: x - size / 2, top: y - size / 2, width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity="0.7" />
            <Stop offset="0.6" stopColor={color} stopOpacity="0.22" />
            <Stop offset="1" stopColor={color} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

const Grain = memo(function Grain({ width, height }: { width: number; height: number }) {
  const random = seeded(42);
  const dots = Array.from({ length: 260 }, () => ({ x: random() * width, y: random() * height, r: 0.5 + random() * 0.7, light: random() > 0.5 }));
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      {dots.map((d, i) => (
        <Circle key={i} cx={d.x} cy={d.y} r={d.r} fill={d.light ? '#fff' : '#000'} opacity={0.06} />
      ))}
    </Svg>
  );
});

/**
 * The screen behind the card: the song's colours as a gradient, with large soft blobs
 * of its cover colours drifting slowly, and a light grain. It crossfades when the
 * song changes.
 */
export function Backdrop({ songId, palette }: { songId: string; palette: Palette }) {
  const { width, height } = useWindowDimensions();
  const random = seeded(hash(songId + 'backdrop'));
  const big = Math.max(width, height);
  const blobs = [
    { color: palette.a, size: big * 0.9, x: width * (0.1 + random() * 0.3), y: height * (0.1 + random() * 0.2), drift: 40, seconds: 11 },
    { color: palette.b, size: big * 0.8, x: width * (0.6 + random() * 0.3), y: height * (0.55 + random() * 0.3), drift: 55, seconds: 14 },
    { color: palette.glow, size: big * 0.6, x: width * (0.5 + random() * 0.4), y: height * (0.15 + random() * 0.3), drift: 35, seconds: 9 },
    { color: palette.a, size: big * 0.55, x: width * random() * 0.4, y: height * (0.7 + random() * 0.25), drift: 45, seconds: 17 },
  ];
  return (
    <Animated.View key={songId} entering={FadeIn.duration(600)} exiting={FadeOut.duration(600)} style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={[palette.top, palette.bottom]} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, styles.soft]}>
        {blobs.map((b, i) => (
          <Blob key={i} id={`blob-${hash(songId)}-${i}`} {...b} />
        ))}
      </View>
      <Grain width={width} height={height} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  blob: { position: 'absolute' },
  soft: { opacity: 0.55, overflow: 'hidden' },
});
