import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Link } from 'expo-router';
import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Cover } from '@/components/Cover';
import { TypeWord } from '@/components/TypeWord';
import { useLibrary } from '@/lib/LibraryProvider';
import {
  cardPose,
  cardSize,
  chipAt,
  COMMIT_DISTANCE,
  directionOf,
  DIRECTIONS,
  isCommitted,
  layoutCloud,
  ORDER,
  SHOW_DISTANCE,
  type Size,
} from '@/lib/swipe';
import { answer, cloudWords, currentSong, describe, setReason, upcomingSong, VERDICTS } from '@/lib/tagging';
import { colors, fonts, paletteFor, type Palette } from '@/lib/theme';
import type { LibraryState, Song, Verdict } from '@/lib/types';

const NEW_WORD = '+ new';
const MAX_WIDTH = 430;
const EXIT_MS = 260;
const SPRING = { damping: 18, stiffness: 220, mass: 0.9 };
const CHIP_SPRING = { damping: 14, stiffness: 320 };
const ICONS: Record<Verdict, keyof typeof Ionicons.glyphMap> = {
  like: 'heart',
  dislike: 'thumbs-down',
  forWhen: 'time',
  notNow: 'moon',
};
const KEYS: Record<string, Verdict> = { ArrowUp: 'like', ArrowDown: 'dislike', ArrowRight: 'forWhen', ArrowLeft: 'notNow' };

type Notice = { text: string; before: LibraryState; verdict: Verdict };
type Typing = { songId: string; title: string; verdict: Verdict };

const haptic = (kind: 'pick' | 'ready' | 'done') => {
  if (Platform.OS === 'web') return;
  const run =
    kind === 'pick'
      ? Haptics.selectionAsync()
      : Haptics.impactAsync(kind === 'ready' ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium);
  run.catch(() => {});
};

/** Everything the gesture shares with the animations, all on the UI thread. */
function useSwipeValues() {
  return {
    tx: useSharedValue(0),
    ty: useSharedValue(0),
    sx: useSharedValue(0),
    sy: useSharedValue(0),
    dir: useSharedValue(-1),
    hover: useSharedValue(-1),
    committed: useSharedValue(false),
    fly: useSharedValue(0),
    back: useSharedValue(0),
    backDir: useSharedValue(-1),
    enabled: useSharedValue(true),
    stage: useSharedValue<Size>({ w: 0, h: 0 }),
    origin: useSharedValue({ x: 0, y: 0 }),
    counts: useSharedValue([5, 5, 5, 5]),
  };
}
type Values = ReturnType<typeof useSwipeValues>;

export default function SwipeScreen() {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { state, ready, saveFailed, update } = useLibrary();
  const [notice, setNotice] = useState<Notice | null>(null);
  const [typing, setTyping] = useState<Typing | null>(null);
  const [stageSize, setStageSize] = useState<Size>({ w: 0, h: 0 });
  const v = useSwipeValues();
  const stage = useRef<ComponentRef<typeof View>>(null);
  const entering = useRef<number | null>(null);

  const song = currentSong(state);
  const upcoming = upcomingSong(state);
  const palette = paletteFor(song?.id ?? '4wen');
  const words = ORDER.map((verdict) => [...cloudWords(state, verdict), NEW_WORD]);
  const card = cardSize(stageSize.w ? stageSize : { w: 375, h: 600 });

  useEffect(() => {
    v.counts.set(words.map((list) => list.length));
  });

  /** Called once the card has left: saves the answer and moves on. */
  const commit = (dirIndex: number, hoverIndex: number) => {
    if (!song) return;
    const verdict = ORDER[dirIndex];
    const picked = hoverIndex >= 0 ? words[dirIndex][hoverIndex] : undefined;
    const typed = picked === NEW_WORD;
    const word = typed ? undefined : picked;
    haptic('done');
    update((s) => answer(s, verdict, new Date().toISOString(), word));
    setNotice({ text: `${song.title}: ${describe(verdict, word)}`, before: state, verdict });
    setTyping(typed ? { songId: song.id, title: song.title, verdict } : null);
  };

  // A new song is on top: put the card back in the middle, or bring an undone one back in.
  useLayoutEffect(() => {
    v.tx.set(0);
    v.ty.set(0);
    v.hover.set(-1);
    v.committed.set(false);
    const back = entering.current;
    entering.current = null;
    v.dir.set(-1);
    v.fly.set(0);
    if (back !== null) {
      v.backDir.set(back);
      v.back.set(1);
      v.back.set(withTiming(0, { duration: reduced ? 0 : 340, easing: Easing.out(Easing.cubic) }));
    }
    v.enabled.set(true);
  }, [song?.id, v, reduced]);

  /** Sends the card off without a drag: for the arrow keys and screen readers. */
  const flyOut = (verdict: Verdict) => {
    if (!song || !v.enabled.get()) return;
    const index = ORDER.indexOf(verdict);
    v.enabled.set(false);
    v.dir.set(index);
    v.committed.set(true);
    v.fly.set(withTiming(1, { duration: reduced ? 0 : EXIT_MS, easing: Easing.in(Easing.quad) }, (finished) => {
      if (finished) scheduleOnRN(commit, index, -1);
    }));
  };

  const live = useRef({ flyOut, typing: false });
  useEffect(() => {
    live.current = { flyOut, typing: typing !== null };
  });

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => {
      const verdict = KEYS[event.key];
      if (!verdict || live.current.typing) return;
      event.preventDefault();
      live.current.flyOut(verdict);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const gesture = usePanGesture({
    enabled: v.enabled,
    minDistance: 2,
    onBegin: (e) => {
      'worklet';
      v.sx.set(e.absoluteX - v.origin.get().x);
      v.sy.set(e.absoluteY - v.origin.get().y);
      v.dir.set(-1);
      v.hover.set(-1);
      v.committed.set(false);
    },
    onUpdate: (e) => {
      'worklet';
      const dx = e.translationX;
      const dy = e.translationY;
      v.tx.set(dx);
      v.ty.set(dy);
      const start = { x: v.sx.get(), y: v.sy.get() };
      const finger = { x: start.x + dx, y: start.y + dy };
      const previous = v.dir.get() >= 0 ? ORDER[v.dir.get()] : undefined;
      const onWord =
        previous !== undefined &&
        v.hover.get() >= 0 &&
        chipAt(layoutCloud(previous, start, v.counts.get()[v.dir.get()], v.stage.get()), finger) >= 0;
      const verdict = directionOf(previous, dx, dy, onWord);
      const index = verdict ? ORDER.indexOf(verdict) : -1;
      const hover = verdict ? chipAt(layoutCloud(verdict, start, v.counts.get()[index], v.stage.get()), finger) : -1;
      const committed = hover >= 0 || isCommitted(verdict, dx, dy);
      if (hover >= 0 && hover !== v.hover.get()) scheduleOnRN(haptic, 'pick');
      else if (committed && !v.committed.get()) scheduleOnRN(haptic, 'ready');
      v.dir.set(index);
      v.hover.set(hover);
      v.committed.set(committed);
    },
    onFinalize: () => {
      'worklet';
      const index = v.dir.get();
      const hover = v.hover.get();
      if (index >= 0 && v.committed.get()) {
        v.enabled.set(false);
        v.fly.set(withTiming(1, { duration: EXIT_MS, easing: Easing.in(Easing.quad) }, (finished) => {
          if (finished) scheduleOnRN(commit, index, hover);
        }));
        return;
      }
      v.dir.set(-1);
      v.hover.set(-1);
      v.committed.set(false);
      v.tx.set(withSpring(0, SPRING));
      v.ty.set(withSpring(0, SPRING));
    },
  });

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setStageSize({ w: width, h: height });
    v.stage.set({ w: width, h: height });
    stage.current?.measureInWindow((x, y) => {
      v.origin.set({ x, y });
    });
  };

  const undo = () => {
    if (!notice) return;
    entering.current = ORDER.indexOf(notice.verdict);
    update(() => notice.before);
    setNotice(null);
    setTyping(null);
  };

  const saveTyped = (word: string) => {
    if (!typing) return;
    update((s) => setReason(s, typing.songId, typing.verdict, word));
    setNotice((n) => n && { ...n, text: `${typing.title}: ${describe(typing.verdict, word)}` });
    setTyping(null);
  };

  if (!ready || !song) return <View style={[styles.screen, { backgroundColor: palette.top }]} />;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.screen}>
      <Animated.View key={song.id} entering={FadeIn.duration(420)} exiting={FadeOut.duration(420)} style={StyleSheet.absoluteFill}>
        <LinearGradient colors={[palette.top, palette.bottom]} style={StyleSheet.absoluteFill} />
      </Animated.View>

      <View style={[styles.column, { paddingTop: insets.top }]}>
        <View ref={stage} onLayout={onLayout} style={styles.stage}>
          {ORDER.map((verdict, index) => (
            <Hint key={verdict} verdict={verdict} values={v} palette={palette} card={card} stage={stageSize.w ? stageSize : { w: 375, h: 600 }} />
          ))}

          <View style={[styles.cardSpot, { width: card.w, height: card.h }]}>
            {upcoming && <Behind key={upcoming.id} song={upcoming} values={v} card={card} />}
            <GestureDetector gesture={gesture} touchAction="none" userSelect="none">
              <SwipeCard song={song} palette={palette} card={card} values={v} onAction={flyOut} />
            </GestureDetector>
          </View>

          {ORDER.map((verdict, index) => (
            <Cloud key={verdict} verdict={verdict} index={index} words={words[index]} values={v} palette={palette} />
          ))}
        </View>

        <View style={[styles.bar, { paddingBottom: insets.bottom + 8 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Undo"
            disabled={!notice}
            onPress={undo}
            style={({ pressed }) => [styles.barButton, !notice && styles.hidden, pressed && styles.pressed]}
          >
            <Ionicons name="arrow-undo" size={22} color={palette.accent} />
          </Pressable>
          <Text style={[styles.notice, saveFailed && styles.problem]} numberOfLines={2} accessibilityLiveRegion="polite">
            {saveFailed ? 'Your tags aren’t being saved on this device.' : (notice?.text ?? 'Swipe the song. Slide onto a word to say why.')}
          </Text>
          <Link href="/tags" asChild>
            <Pressable accessibilityRole="link" accessibilityLabel="Your tags" style={({ pressed }) => [styles.barButton, pressed && styles.pressed]}>
              <Ionicons name="albums" size={22} color={palette.accent} />
            </Pressable>
          </Link>
        </View>

        {typing && (
          <TypeWord
            key={typing.songId + typing.verdict}
            title={typing.title}
            verdict={typing.verdict}
            palette={palette}
            bottomInset={insets.bottom}
            onWord={saveTyped}
            onClose={() => setTyping(null)}
          />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

/** How far into the swipe we are, 0 to 1, for things that fade or grow with it. */
function progressOf(v: Values) {
  'worklet';
  return Math.min(1, Math.hypot(v.tx.get(), v.ty.get()) / COMMIT_DISTANCE);
}

type CardProps = { song: Song; palette: Palette; card: Size; values: Values; onAction: (verdict: Verdict) => void };

function SwipeCard({ song, palette, card, values: v, onAction }: CardProps) {
  const style = useAnimatedStyle(() => {
    const verdict = v.dir.get() >= 0 ? ORDER[v.dir.get()] : undefined;
    const pose = cardPose(verdict, v.tx.get(), v.ty.get());
    const away = verdict ? DIRECTIONS[verdict] : { x: 0, y: 0 };
    const fly = v.fly.get();
    // An undone card comes back in from the side it left by.
    const back = v.back.get();
    const from = v.backDir.get() >= 0 ? DIRECTIONS[ORDER[v.backDir.get()]] : { x: 0, y: 0 };
    const distance = Math.max(v.stage.get().w, v.stage.get().h) * 1.1;
    return {
      opacity: pose.opacity * (1 - fly * 0.4) * (1 - back * 0.4),
      transform: [
        { translateX: pose.x + (away.x * fly + from.x * back) * distance },
        { translateY: pose.y + (away.y * fly + from.y * back) * distance },
        { rotate: `${pose.rotate + away.x * fly * 14}deg` },
        { scale: pose.scale * (1 - fly * 0.15) },
      ],
    };
  });

  return (
    <Animated.View
      accessible
      accessibilityLabel={`${song.title} by ${song.artist}`}
      accessibilityHint="Swipe up to like, down to dislike, right for a moment it fits, left for not now"
      accessibilityActions={ORDER.map((verdict) => ({ name: verdict, label: VERDICTS[verdict].label }))}
      onAccessibilityAction={(event) => onAction(event.nativeEvent.actionName as Verdict)}
      style={[styles.grab, style]}
    >
      <CardFace song={song} card={card} />
      {ORDER.map((verdict, index) => (
        <Stamp key={verdict} verdict={verdict} index={index} values={v} palette={palette} />
      ))}
    </Animated.View>
  );
}

function CardFace({ song, card }: { song: Song; card: Size }) {
  const inset = Math.round(card.w * 0.07);
  return (
    <View style={[styles.card, { width: card.w, height: card.h, padding: inset, borderRadius: card.w * 0.11 }]}>
      <Cover songId={song.id} size={card.w - inset * 2} />
      <View style={styles.cardText}>
        <Text style={[styles.title, { fontSize: Math.round(card.w * 0.078) }]} numberOfLines={2} maxFontSizeMultiplier={1.2}>
          {song.title}
        </Text>
        <Text style={[styles.artist, { fontSize: Math.round(card.w * 0.052) }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
          {song.artist}
        </Text>
      </View>
    </View>
  );
}

/**
 * The next song waits underneath, small and faint, so it never fills the space the
 * words need. It only grows into place once the top card is on its way out.
 */
function Behind({ song, values: v, card }: { song: Song; values: Values; card: Size }) {
  const style = useAnimatedStyle(() => {
    const drag = progressOf(v);
    const fly = v.fly.get();
    return {
      opacity: interpolate(fly, [0, 1], [interpolate(drag, [0, 1], [0.55, 0]), 1]),
      transform: [{ translateY: interpolate(fly, [0, 1], [28, 0]) }, { scale: interpolate(fly, [0, 1], [0.86, 1]) }],
    };
  });
  return (
    <Animated.View entering={FadeIn.duration(260)} style={[styles.behind, style]} importantForAccessibility="no-hide-descendants">
      <CardFace song={song} card={card} />
    </Animated.View>
  );
}

function Stamp({ verdict, index, values: v, palette }: { verdict: Verdict; index: number; values: Values; palette: Palette }) {
  const style = useAnimatedStyle(() => {
    const on = v.dir.get() === index && v.committed.get();
    return {
      opacity: withTiming(on ? 1 : 0, { duration: on ? 120 : 90 }),
      transform: [{ rotate: '-8deg' }, { scale: on ? withSpring(1, CHIP_SPRING) : withTiming(0.7, { duration: 90 }) }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.stamp, { borderColor: palette.accent }, style]}>
      <Ionicons name={ICONS[verdict]} size={22} color={palette.accent} />
      <Text style={[styles.stampText, { color: palette.accent }]}>{VERDICTS[verdict].label}</Text>
    </Animated.View>
  );
}

/** The four labels around the card. They step back as soon as a swipe starts. */
function Hint({ verdict, values: v, palette, card, stage }: { verdict: Verdict; values: Values; palette: Palette; card: Size; stage: Size }) {
  const d = DIRECTIONS[verdict];
  const style = useAnimatedStyle(() => {
    const fade = 1 - Math.min(1, Math.hypot(v.tx.get(), v.ty.get()) / SHOW_DISTANCE);
    return { opacity: v.fly.get() > 0 ? 0 : fade * 0.9 };
  });
  const offset = { x: d.x * Math.min(card.w / 2 + 32, stage.w / 2 - 30), y: d.y * (card.h / 2 + 30) };
  return (
    <Animated.View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={[styles.hint, { transform: [{ translateX: offset.x }, { translateY: offset.y }] }, style]}
    >
      <Ionicons name={ICONS[verdict]} size={18} color={palette.accent} />
      <Text style={[styles.hintText, { color: palette.accent }]}>{VERDICTS[verdict].label}</Text>
    </Animated.View>
  );
}

type CloudProps = { verdict: Verdict; index: number; words: string[]; values: Values; palette: Palette };

function Cloud({ verdict, index, words, values: v, palette }: CloudProps) {
  const question = useAnimatedStyle(() => {
    const active = v.dir.get() === index && v.fly.get() === 0;
    const rects = layoutCloud(verdict, { x: v.sx.get(), y: v.sy.get() }, v.counts.get()[index], v.stage.get());
    let left = Infinity;
    let right = -Infinity;
    let top = Infinity;
    for (const r of rects) {
      left = Math.min(left, r.x);
      right = Math.max(right, r.x + r.w);
      top = Math.min(top, r.y);
    }
    const width = 240;
    const x = Math.max(8, Math.min(v.stage.get().w - width - 8, (left + right) / 2 - width / 2));
    const y = Math.max(4, top - 30);
    return { left: x, top: y, width, opacity: withTiming(active ? 1 : 0, { duration: active ? 160 : 80 }) };
  });

  return (
    <>
      <Animated.Text pointerEvents="none" style={[styles.question, { color: palette.accent }, question]} numberOfLines={1}>
        {VERDICTS[verdict].question}
      </Animated.Text>
      {words.map((word, i) => (
        <Chip key={word} word={word} index={i} verdict={verdict} dirIndex={index} values={v} palette={palette} />
      ))}
    </>
  );
}

type ChipProps = { word: string; index: number; verdict: Verdict; dirIndex: number; values: Values; palette: Palette };

function Chip({ word, index, verdict, dirIndex, values: v, palette }: ChipProps) {
  const isNew = word === NEW_WORD;
  const box = useAnimatedStyle(() => {
    const active = v.dir.get() === dirIndex && v.fly.get() === 0;
    const rect = layoutCloud(verdict, { x: v.sx.get(), y: v.sy.get() }, v.counts.get()[dirIndex], v.stage.get())[index];
    if (!rect) return { opacity: 0 };
    const on = active && v.hover.get() === index;
    return {
      left: rect.x,
      top: rect.y,
      width: rect.w,
      height: rect.h,
      backgroundColor: on ? palette.accent : 'rgba(255,255,255,0.96)',
      opacity: active ? withDelay(index * 35, withTiming(1, { duration: 140 })) : withTiming(0, { duration: 80 }),
      transform: [{ scale: active ? withSpring(on ? 1.16 : 1, CHIP_SPRING) : 0.6 }],
    };
  });
  const text = useAnimatedStyle(() => ({
    color: v.dir.get() === dirIndex && v.hover.get() === index ? colors.paper : palette.accent,
  }));

  return (
    <Animated.View pointerEvents="none" style={[styles.chip, isNew && [styles.chipNew, { borderColor: palette.accent }], box]}>
      <Animated.Text style={[styles.chipText, text]} numberOfLines={1}>
        {word}
      </Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  column: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  cardSpot: { alignItems: 'center', justifyContent: 'center' },
  grab: { position: 'absolute', cursor: 'grab' } as object,
  card: {
    backgroundColor: colors.paper,
    alignItems: 'center',
    shadowColor: '#1B1035',
    shadowOpacity: 0.18,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 14 },
    elevation: 10,
  },
  cardText: { flex: 1, justifyContent: 'center', alignSelf: 'stretch' },
  behind: { position: 'absolute' },
  title: { fontFamily: fonts.heavy, color: colors.ink, textAlign: 'center', letterSpacing: -0.3 },
  artist: { fontFamily: fonts.medium, color: colors.soft, textAlign: 'center', marginTop: 2 },
  stamp: {
    position: 'absolute',
    top: '30%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 3,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  stampText: { fontFamily: fonts.heavy, fontSize: 24, textTransform: 'uppercase', letterSpacing: 1.5 },
  hint: { position: 'absolute', alignItems: 'center', gap: 2, width: 58 },
  hintText: { fontFamily: fonts.bold, fontSize: 12, textAlign: 'center' },
  question: { position: 'absolute', fontFamily: fonts.heavy, fontSize: 17, textAlign: 'center' },
  chip: {
    position: 'absolute',
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    shadowColor: '#1B1035',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  chipNew: { borderWidth: 2, borderStyle: 'dashed' },
  chipText: { fontFamily: fonts.bold, fontSize: 17 },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, minHeight: 64 },
  barButton: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.7)' },
  hidden: { opacity: 0 },
  pressed: { transform: [{ scale: 0.92 }] },
  notice: { flex: 1, fontFamily: fonts.medium, fontSize: 14, lineHeight: 19, color: colors.ink, textAlign: 'center', paddingHorizontal: 8 },
  problem: { color: colors.problem },
});
