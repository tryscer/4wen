import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { fonts, hash, type Palette } from '@/lib/theme';

/** A made-up length and tempo for each song, so the pretend playback looks like that song's. */
export function trackOf(songId: string) {
  const h = hash(songId + 'track');
  return { seconds: 150 + (h % 130), bpm: 84 + ((h >>> 8) % 50) };
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function Bar({ peak, beat, delay, color }: { peak: number; beat: number; delay: number; color: string }) {
  const reduced = useReducedMotion();
  const level = useSharedValue(0.45);
  useEffect(() => {
    if (reduced) return;
    level.set(
      withDelay(delay, withRepeat(withSequence(withTiming(peak, { duration: beat * 0.4 }), withTiming(0.2, { duration: beat * 0.6 })), -1)),
    );
    return () => cancelAnimation(level);
  }, [reduced, peak, beat, delay, level]);
  const style = useAnimatedStyle(() => ({ height: 3 + level.get() * 11 }));
  return <Animated.View style={[styles.bar, { backgroundColor: color }, style]} />;
}

/**
 * The cover of the song on top, playing: it pulses lightly on the beat, a level meter
 * bounces in the corner with the time, and a line along the bottom runs through the
 * song's made-up length. Nothing actually plays.
 */
type Props = { songId: string; palette: Palette; size: number; paused?: boolean; children: ReactNode };

export function NowPlaying({ songId, palette, size, paused = false, children }: Props) {
  const { seconds, bpm } = trackOf(songId);
  const beat = 60000 / bpm;
  const reduced = useReducedMotion();
  const [elapsed, setElapsed] = useState(0);
  const at = useRef(0);
  const progress = useSharedValue(0);
  const pulse = useSharedValue(0);

  // Plays from where it was; pausing (while the screen is flipped over) stops everything.
  useEffect(() => {
    if (paused) return;
    const started = Date.now() - at.current * 1000;
    const tick = setInterval(() => {
      at.current = ((Date.now() - started) / 1000) % seconds;
      setElapsed(at.current);
    }, 1000);
    const full = seconds * 1000;
    progress.set(at.current / seconds);
    progress.set(
      withSequence(
        withTiming(1, { duration: full - at.current * 1000, easing: Easing.linear }),
        withRepeat(withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: full, easing: Easing.linear })), -1),
      ),
    );
    if (!reduced) {
      pulse.set(withRepeat(withSequence(withTiming(1, { duration: 70 }), withTiming(0, { duration: beat - 70, easing: Easing.out(Easing.quad) })), -1));
    }
    return () => {
      clearInterval(tick);
      cancelAnimation(progress);
      cancelAnimation(pulse);
    };
  }, [seconds, beat, reduced, paused, progress, pulse]);

  const coverStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pulse.get() * 0.014 }] }));
  const fill = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));

  return (
    <View style={{ width: size, height: size }} accessible accessibilityLabel={`Playing, ${clock(elapsed)} of ${clock(seconds)}`}>
      <Animated.View style={coverStyle}>{children}</Animated.View>
      <View style={styles.pill}>
        <View style={styles.eq}>
          {[0.55, 1, 0.7, 0.9].map((peak, i) => (
            <Bar key={i} peak={peak} beat={beat * (i % 2 ? 1 : 0.5)} delay={i * 80} color={palette.accent} />
          ))}
        </View>
        <Text style={[styles.time, { color: palette.accent }]}>
          {clock(elapsed)} / {clock(seconds)}
        </Text>
      </View>
      <View style={[styles.track, { width: size - 24 }]}>
        <Animated.View style={[styles.fill, fill]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    position: 'absolute',
    left: 10,
    top: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.88)',
  },
  eq: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 14 },
  bar: { width: 3, borderRadius: 1.5 },
  time: { fontFamily: fonts.bold, fontSize: 11, fontVariant: ['tabular-nums'] },
  track: { position: 'absolute', left: 12, bottom: 10, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)', overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.95)' },
});
