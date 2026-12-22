import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Link } from 'expo-router';
import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Backdrop } from '@/components/Backdrop';
import { Cover } from '@/components/Cover';
import { NowPlaying } from '@/components/NowPlaying';
import { About } from '@/components/About';
import { Logo } from '@/components/Logo';
import { TypeWord } from '@/components/TypeWord';
import { useLibrary } from '@/lib/LibraryProvider';
import {
  cardPose,
  cardSize,
  COMMIT_DISTANCE,
  cursorIn,
  directionOf,
  DIRECTIONS,
  isCommitted,
  layoutFan,
  NO_WORD_RADIUS,
  ORDER,
  pickChip,
  SHOW_DISTANCE,
  type Fan,
  type Size,
} from '@/lib/swipe';
import { answer, cloudWords, currentSong, describe, upcomingSong, VERDICTS } from '@/lib/tagging';
import { colors, fonts, paletteFor, type Palette } from '@/lib/theme';
import type { LibraryState, Song, Verdict } from '@/lib/types';

const NEW_WORD = '+ new';
const MAX_WIDTH = 430;
const EXIT_MS = 260;
/** How small the card gets while it waits for a word you type. */
const PARKED = 0.32;
/** Idle: the first nudge after this long untouched, then one every NUDGE_EVERY, at most NUDGES in all. */
const IDLE_MS = 5000;
const NUDGE_EVERY = 7000;
const NUDGES = 4;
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
  const values = {
    tx: useSharedValue(0),
    ty: useSharedValue(0),
    sx: useSharedValue(0),
    sy: useSharedValue(0),
    dir: useSharedValue(-1),
    hover: useSharedValue(-1),
    committed: useSharedValue(false),
    /** Where the finger was when the answer counted, and the fan opened there. */
    anchor: useSharedValue({ x: 0, y: 0 }),
    fan: useSharedValue<Fan>({ chips: [], centre: { x: 0, y: 0 } }),
    open: useSharedValue(0),
    cursor: useSharedValue({ x: 0, y: 0 }),
    fly: useSharedValue(0),
    back: useSharedValue(0),
    backDir: useSharedValue(-1),
    park: useSharedValue(0),
    enabled: useSharedValue(true),
    stage: useSharedValue<Size>({ w: 0, h: 0 }),
    card: useSharedValue<Size>({ w: 0, h: 0 }),
    origin: useSharedValue({ x: 0, y: 0 }),
    counts: useSharedValue([7, 7, 7, 7]),
    /** Idle motion: a slow loop for the float and the labels, and the occasional nudge. */
    clock: useSharedValue(0),
    nudge: useSharedValue(0),
    nudgeDir: useSharedValue(0),
  };
  // The shared values themselves never change, so keep the first object: effects that
  // depend on it then run only when they mean to, not on every render.
  return useState(values)[0];
}
type Values = ReturnType<typeof useSwipeValues>;

export default function SwipeScreen() {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { state, ready, saveFailed, update } = useLibrary();
  const [notice, setNotice] = useState<Notice | null>(null);
  const [typing, setTyping] = useState<Verdict | null>(null);
  const [about, setAbout] = useState(false);
  const flip = useSharedValue(0);
  const [stageSize, setStageSize] = useState<Size>({ w: 0, h: 0 });
  const v = useSwipeValues();
  const stage = useRef<ComponentRef<typeof View>>(null);
  const entering = useRef<number | null>(null);
  const idle = useRef({ timer: 0 as ReturnType<typeof setTimeout> | 0, nudges: 0 });

  const song = currentSong(state);
  const upcoming = upcomingSong(state);
  const palette = paletteFor(song?.id ?? '4wen');
  const words = ORDER.map((verdict) => [...cloudWords(state, verdict), NEW_WORD]);
  const shownStage = stageSize.w ? stageSize : { w: 375, h: 600 };
  const card = cardSize(shownStage);

  useEffect(() => {
    v.counts.set(words.map((list) => list.length));
    v.card.set(card);
  });

  // The slow idle loop. Off when the phone asks for less motion.
  useEffect(() => {
    if (reduced) return;
    v.clock.set(withRepeat(withTiming(1, { duration: 6000, easing: Easing.linear }), -1));
    return () => cancelAnimation(v.clock);
  }, [reduced, v]);

  /** Every touch starts the idle wait over; after a while untouched, the card shows a way to go. */
  const poke = () => {
    if (idle.current.timer) clearTimeout(idle.current.timer);
    idle.current.timer = 0;
    if (reduced || idle.current.nudges >= NUDGES) return;
    const wait = idle.current.nudges === 0 ? IDLE_MS : NUDGE_EVERY;
    idle.current.timer = setTimeout(() => {
      if (!v.enabled.get()) return poke();
      v.nudgeDir.set(idle.current.nudges % ORDER.length);
      idle.current.nudges += 1;
      v.nudge.set(
        withSequence(
          withTiming(1, { duration: 520, easing: Easing.inOut(Easing.cubic) }),
          withTiming(1, { duration: 260 }),
          withTiming(0, { duration: 480, easing: Easing.inOut(Easing.cubic) }),
        ),
      );
      poke();
    }, wait);
  };

  useEffect(() => {
    const box = idle.current;
    poke();
    return () => {
      if (box.timer) clearTimeout(box.timer);
    };
    // Restart the wait for each new song only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song?.id]);

  /** Saves the answer once the card has left, and moves on. */
  const finish = (dirIndex: number, word: string | null) => {
    if (!song) return;
    const verdict = ORDER[dirIndex];
    const said = word ?? undefined;
    haptic('done');
    update((s) => answer(s, verdict, new Date().toISOString(), said));
    setNotice({ text: `${song.title}: ${describe(verdict, said)}`, before: state, verdict });
    setTyping(null);
  };

  const commit = (dirIndex: number, hoverIndex: number) => {
    finish(dirIndex, hoverIndex >= 0 ? (words[dirIndex][hoverIndex] ?? null) : null);
  };

  // A new song is on top: put the card back in the middle, or bring an undone one back in.
  useLayoutEffect(() => {
    v.tx.set(0);
    v.ty.set(0);
    v.hover.set(-1);
    v.committed.set(false);
    v.open.set(0);
    v.park.set(0);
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

  /** Sends the card off: for the arrow keys, screen readers, and a word typed after "+ new". */
  const flyOut = (verdict: Verdict, word: string | null = null) => {
    if (!song) return;
    const index = ORDER.indexOf(verdict);
    v.enabled.set(false);
    v.dir.set(index);
    v.committed.set(true);
    v.open.set(withTiming(0, { duration: 120 }));
    v.fly.set(
      withTiming(1, { duration: reduced ? 0 : EXIT_MS, easing: Easing.in(Easing.quad) }, (finished) => {
        if (finished) scheduleOnRN(finish, index, word);
      }),
    );
  };

  /** "+ new" was picked: the song stays, parked small at the top, while you type. */
  const startTyping = (dirIndex: number) => {
    setTyping(ORDER[dirIndex]);
  };

  const cancelTyping = () => {
    setTyping(null);
    v.dir.set(-1);
    v.hover.set(-1);
    v.committed.set(false);
    v.tx.set(withSpring(0, SPRING));
    v.ty.set(withSpring(0, SPRING));
    v.park.set(withSpring(0, SPRING));
    v.enabled.set(true);
  };

  const live = useRef({ flyOut, busy: false });
  useEffect(() => {
    live.current = { flyOut, busy: about || typing !== null || !v.enabled.get() };
  });

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => {
      const verdict = KEYS[event.key];
      if (!verdict || live.current.busy) return;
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
      v.nudge.set(withTiming(0, { duration: 120 }));
      scheduleOnRN(poke);
    },
    onUpdate: (e) => {
      'worklet';
      const dx = e.translationX;
      const dy = e.translationY;
      v.tx.set(dx);
      v.ty.set(dy);
      const start = { x: v.sx.get(), y: v.sy.get() };
      const finger = { x: start.x + dx, y: start.y + dy };

      // Coming most of the way back closes the fan again.
      if (v.committed.get() && Math.hypot(dx, dy) < COMMIT_DISTANCE - 40) {
        v.committed.set(false);
        v.hover.set(-1);
        v.open.set(withTiming(0, { duration: 120 }));
      }
      const previous = v.dir.get() >= 0 ? ORDER[v.dir.get()] : undefined;
      const verdict = directionOf(previous, dx, dy, v.committed.get());
      const index = verdict ? ORDER.indexOf(verdict) : -1;
      v.dir.set(index);

      if (!v.committed.get() && verdict && isCommitted(verdict, dx, dy)) {
        v.committed.set(true);
        v.anchor.set(finger);
        v.fan.set(layoutFan(verdict, start, finger, v.counts.get()[index], v.stage.get(), v.card.get()));
        v.open.set(withTiming(1, { duration: 260, easing: Easing.out(Easing.back(1.4)) }));
        scheduleOnRN(haptic, 'ready');
      }
      if (v.committed.get()) {
        const cursor = cursorIn(v.fan.get(), v.anchor.get(), finger);
        v.cursor.set(cursor);
        const hover = pickChip(v.fan.get(), cursor);
        if (hover >= 0 && hover !== v.hover.get()) scheduleOnRN(haptic, 'pick');
        v.hover.set(hover);
      }
    },
    onFinalize: () => {
      'worklet';
      const index = v.dir.get();
      const hover = v.hover.get();
      if (index >= 0 && v.committed.get()) {
        v.enabled.set(false);
        v.open.set(withTiming(0, { duration: 140 }));
        if (hover === v.counts.get()[index] - 1) {
          v.park.set(withSpring(1, SPRING));
          scheduleOnRN(startTyping, index);
          return;
        }
        v.fly.set(
          withTiming(1, { duration: EXIT_MS, easing: Easing.in(Easing.quad) }, (finished) => {
            if (finished) scheduleOnRN(commit, index, hover);
          }),
        );
        return;
      }
      v.dir.set(-1);
      v.hover.set(-1);
      v.committed.set(false);
      v.open.set(0);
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

  /** Turns the whole screen over like a card, to the note about what this is. The music waits. */
  const turn = (over: boolean) => {
    setAbout(over);
    v.enabled.set(!over && typing === null);
    flip.set(withTiming(over ? 1 : 0, { duration: reduced ? 220 : 620, easing: Easing.inOut(Easing.cubic) }));
  };
  const front = useAnimatedStyle(() => {
    const f = flip.get();
    return reduced
      ? { opacity: 1 - f }
      : { opacity: f < 0.5 ? 1 : 0, transform: [{ perspective: 1400 }, { rotateY: `${f * 180}deg` }, { scale: 1 - Math.sin(f * Math.PI) * 0.08 }] };
  });
  const backSide = useAnimatedStyle(() => {
    const f = flip.get();
    return reduced
      ? { opacity: f }
      : { opacity: f < 0.5 ? 0 : 1, transform: [{ perspective: 1400 }, { rotateY: `${f * 180 - 180}deg` }, { scale: 1 - Math.sin(f * Math.PI) * 0.08 }] };
  });

  if (!ready || !song) return <View style={[styles.screen, { backgroundColor: palette.top }]} />;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.screen}>
      <Backdrop songId={song.id} palette={palette} />

      <View style={[styles.column, { paddingTop: insets.top }]}>
        <Animated.View style={[styles.face, front]} pointerEvents={about ? 'none' : 'auto'} aria-hidden={about}>
          <View style={styles.header}>
            <Logo size={30} palette={palette} />
            <Text style={[styles.brand, { color: palette.accent }]} accessibilityRole="header">
              4wen
            </Text>
          </View>
          <View ref={stage} onLayout={onLayout} style={styles.stage}>
            {ORDER.map((verdict, index) => (
              <Hint key={verdict} verdict={verdict} index={index} values={v} palette={palette} card={card} stage={shownStage} />
            ))}

            <View style={[styles.cardSpot, { width: card.w, height: card.h }]}>
              {upcoming && <Behind key={upcoming.id} song={upcoming} values={v} card={card} />}
              <GestureDetector gesture={gesture} touchAction="none" userSelect="none">
                <SwipeCard song={song} palette={palette} card={card} values={v} paused={about} onAction={flyOut} />
              </GestureDetector>
              <Ghost values={v} />
            </View>

            {ORDER.map((verdict, index) => (
              <FanView key={verdict} verdict={verdict} index={index} words={words[index]} values={v} palette={palette} />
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
            <View style={styles.middleBar}>
              <Text style={[styles.notice, saveFailed && styles.problem]} numberOfLines={2} accessibilityLiveRegion="polite">
                {saveFailed ? 'Your tags aren’t being saved on this device.' : (notice?.text ?? 'Swipe the song. Keep going toward a word to say why.')}
              </Text>
              <Pressable accessibilityRole="button" onPress={() => turn(true)} hitSlop={8} style={({ pressed }) => [styles.what, pressed && styles.pressed]}>
                <Text style={[styles.whatText, { color: palette.accent }]}>What is this?</Text>
              </Pressable>
            </View>
            <Link href="/tags" asChild>
              <Pressable accessibilityRole="link" accessibilityLabel="Your tags" style={({ pressed }) => [styles.barButton, pressed && styles.pressed]}>
                <Ionicons name="albums" size={22} color={palette.accent} />
              </Pressable>
            </Link>
          </View>

          {typing && (
            <TypeWord
              key={song.id + typing}
              verdict={typing}
              state={state}
              inFan={cloudWords(state, typing)}
              palette={palette}
              bottomInset={insets.bottom}
              onSave={(word) => flyOut(typing, word)}
              onSkip={() => flyOut(typing)}
              onCancel={cancelTyping}
            />
          )}
        </Animated.View>

        <Animated.View style={[styles.face, styles.backFace, backSide]} pointerEvents={about ? 'auto' : 'none'} aria-hidden={!about}>
          {about && <About palette={palette} bottomInset={insets.bottom} onBack={() => turn(false)} />}
        </Animated.View>
      </View>
    </KeyboardAvoidingView>
  );
}

/** How far into the swipe we are, 0 to 1, for things that fade or grow with it. */
function progressOf(v: Values) {
  'worklet';
  return Math.min(1, Math.hypot(v.tx.get(), v.ty.get()) / COMMIT_DISTANCE);
}

/** 1 while nothing is happening, falling to 0 as soon as a finger or an animation moves the card. */
function stillness(v: Values) {
  'worklet';
  return Math.max(0, 1 - Math.hypot(v.tx.get(), v.ty.get()) / 16) * (1 - v.fly.get()) * (1 - v.park.get()) * (1 - v.back.get());
}

type CardProps = { song: Song; palette: Palette; card: Size; values: Values; paused: boolean; onAction: (verdict: Verdict) => void };

function SwipeCard({ song, palette, card, values: v, paused, onAction }: CardProps) {
  const style = useAnimatedStyle(() => {
    const verdict = v.dir.get() >= 0 ? ORDER[v.dir.get()] : undefined;
    // Once the answer counts, the card stays put while the thumb picks a word.
    const committed = v.committed.get();
    const dx = committed ? v.anchor.get().x - v.sx.get() : v.tx.get();
    const dy = committed ? v.anchor.get().y - v.sy.get() : v.ty.get();
    const pose = cardPose(verdict, dx, dy);
    const away = verdict ? DIRECTIONS[verdict] : { x: 0, y: 0 };
    const fly = v.fly.get();
    const stage = v.stage.get();
    const distance = Math.max(stage.w, stage.h) * 1.1;
    // An undone card comes back in from the side it left by.
    const back = v.back.get();
    const from = v.backDir.get() >= 0 ? DIRECTIONS[ORDER[v.backDir.get()]] : { x: 0, y: 0 };
    // Waiting for a typed word: small, at the top.
    const park = v.park.get();
    const parkY = -stage.h / 2 + (v.card.get().h * PARKED) / 2 + 14;
    // Idle: a gentle float and tilt, and now and then a nudge toward one of the ways to go.
    const calm = stillness(v);
    const t = v.clock.get() * Math.PI * 2;
    const nudge = v.nudge.get();
    const toward = DIRECTIONS[ORDER[v.nudgeDir.get()]];
    const x = pose.x * (1 - park) + toward.x * nudge * 38;
    const y = pose.y * (1 - park) + parkY * park + Math.sin(t) * 5 * calm + toward.y * nudge * 38;
    return {
      opacity: pose.opacity * (1 - fly * 0.4) * (1 - back * 0.4),
      transform: [
        { translateX: x + (away.x * fly + from.x * back) * distance },
        { translateY: y + (away.y * fly + from.y * back) * distance },
        { rotate: `${pose.rotate * (1 - park) + away.x * fly * 14 + Math.sin(t + 1.3) * 1.4 * calm + toward.x * nudge * 5}deg` },
        { scale: (pose.scale * (1 - park) + PARKED * park) * (1 - fly * 0.15) },
      ],
    };
  });

  return (
    <Animated.View
      accessible
      accessibilityLabel={`${song.title} by ${song.artist}, playing`}
      accessibilityHint="Swipe up to like, down to dislike, right for a moment it fits, left for not now"
      accessibilityActions={ORDER.map((verdict) => ({ name: verdict, label: VERDICTS[verdict].label }))}
      onAccessibilityAction={(event) => onAction(event.nativeEvent.actionName as Verdict)}
      style={[styles.grab, style]}
    >
      <CardFace song={song} card={card} palette={palette} playing paused={paused} />
      {ORDER.map((verdict, index) => (
        <Stamp key={verdict} verdict={verdict} index={index} values={v} palette={palette} />
      ))}
    </Animated.View>
  );
}

type FaceProps = { song: Song; card: Size; palette: Palette; playing?: boolean; paused?: boolean };

function CardFace({ song, card, palette, playing = false, paused = false }: FaceProps) {
  const inset = Math.round(card.w * 0.07);
  const size = card.w - inset * 2;
  return (
    <View style={[styles.card, { width: card.w, height: card.h, padding: inset, borderRadius: card.w * 0.11 }]}>
      {playing ? (
        <NowPlaying key={song.id} songId={song.id} palette={palette} size={size} paused={paused}>
          <Cover songId={song.id} size={size} />
        </NowPlaying>
      ) : (
        <Cover songId={song.id} size={size} />
      )}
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
  const palette = paletteFor(song.id);
  const style = useAnimatedStyle(() => {
    const drag = Math.max(progressOf(v), v.park.get());
    const fly = v.fly.get();
    return {
      opacity: interpolate(fly, [0, 1], [interpolate(drag, [0, 1], [0.55, 0]), 1]),
      transform: [{ translateY: interpolate(fly, [0, 1], [28, 0]) }, { scale: interpolate(fly, [0, 1], [0.86, 1]) }],
    };
  });
  return (
    // The fade-in sits on a wrapper, so it doesn't fight the opacity the swipe animates.
    <Animated.View entering={FadeIn.duration(260)} style={styles.behind} aria-hidden>
      <Animated.View style={style}>
        <CardFace song={song} card={card} palette={palette} />
      </Animated.View>
    </Animated.View>
  );
}

/** A faint thumb that drags the card along when it nudges, so it's clear the card is meant to be swiped. */
function Ghost({ values: v }: { values: Values }) {
  const style = useAnimatedStyle(() => {
    const nudge = v.nudge.get();
    const toward = DIRECTIONS[ORDER[v.nudgeDir.get()]];
    return {
      opacity: Math.min(1, nudge * 2.5) * 0.9,
      transform: [{ translateX: toward.x * nudge * 38 }, { translateY: 30 + toward.y * nudge * 38 }, { scale: 1 - nudge * 0.08 }],
    };
  });
  return <Animated.View aria-hidden pointerEvents="none" style={[styles.ghost, style]} />;
}

function Stamp({ verdict, index, values: v, palette }: { verdict: Verdict; index: number; values: Values; palette: Palette }) {
  const style = useAnimatedStyle(() => {
    const on = v.dir.get() === index && v.committed.get() && v.park.get() === 0;
    return {
      opacity: withTiming(on ? 1 : 0, { duration: on ? 120 : 90 }),
      transform: [{ rotate: '-8deg' }, { scale: on ? withSpring(1, CHIP_SPRING) : withTiming(0.7, { duration: 90 }) }],
    };
  });
  return (
    <Animated.View aria-hidden pointerEvents="none" style={[styles.stamp, { borderColor: palette.accent }, style]}>
      <Ionicons name={ICONS[verdict]} size={22} color={palette.accent} />
      <Text style={[styles.stampText, { color: palette.accent }]}>{VERDICTS[verdict].label}</Text>
    </Animated.View>
  );
}

type HintProps = { verdict: Verdict; index: number; values: Values; palette: Palette; card: Size; stage: Size };

/** The four labels around the card. They pulse in turn while you wait, and step back as soon as a swipe starts. */
function Hint({ verdict, index, values: v, palette, card, stage }: HintProps) {
  const d = DIRECTIONS[verdict];
  const style = useAnimatedStyle(() => {
    const fade = 1 - Math.min(1, Math.hypot(v.tx.get(), v.ty.get()) / SHOW_DISTANCE);
    const calm = stillness(v);
    // Each label gets a quarter of the loop to swell, one after another.
    const phase = (v.clock.get() * 4 - index + 4) % 4;
    const swell = phase < 1 ? Math.sin(phase * Math.PI) : 0;
    const nudged = v.nudgeDir.get() === index ? v.nudge.get() : 0;
    const lift = Math.max(swell * calm, nudged);
    return {
      opacity: v.fly.get() > 0 || v.park.get() > 0 ? 0 : fade * (0.72 + 0.28 * lift),
      transform: [{ scale: 1 + 0.16 * lift }],
    };
  });
  const offset = { x: d.x * Math.min(card.w / 2 + 34, stage.w / 2 - 35), y: d.y * (card.h / 2 + 30) };
  return (
    <View
      aria-hidden
      pointerEvents="none"
      style={[styles.hintSpot, { transform: [{ translateX: offset.x }, { translateY: offset.y }] }]}
    >
      <Animated.View style={[styles.hint, style]}>
        <Ionicons name={ICONS[verdict]} size={18} color={palette.accent} />
        <Text style={[styles.hintText, { color: palette.accent }]}>{VERDICTS[verdict].label}</Text>
      </Animated.View>
    </View>
  );
}

type FanProps = { verdict: Verdict; index: number; words: string[]; values: Values; palette: Palette };

/**
 * The words for one direction, opening out of the thumb in a fan once the answer
 * counts. The ring in the middle is "no word": let go there and the answer stands
 * alone. A dot shows where the thumb is pointing.
 */
function FanView({ verdict, index, words, values: v, palette }: FanProps) {
  const middle = useAnimatedStyle(() => {
    const active = v.dir.get() === index;
    const open = active ? v.open.get() : 0;
    const c = v.fan.get().centre;
    const none = v.hover.get() < 0;
    return {
      left: c.x - NO_WORD_RADIUS,
      top: c.y - NO_WORD_RADIUS,
      opacity: open * (none ? 1 : 0.55),
      transform: [{ scale: 0.4 + 0.6 * open }],
      backgroundColor: none ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.6)',
    };
  });
  const dot = useAnimatedStyle(() => {
    const active = v.dir.get() === index;
    const p = v.cursor.get();
    return { left: p.x - 8, top: p.y - 8, opacity: active ? v.open.get() : 0 };
  });
  const question = useAnimatedStyle(() => {
    const active = v.dir.get() === index;
    const { chips, centre } = v.fan.get();
    const stage = v.stage.get();
    let top = Infinity;
    let bottom = -Infinity;
    for (const r of chips) {
      top = Math.min(top, r.y);
      bottom = Math.max(bottom, r.y + r.h);
    }
    // Above the fan if it opens upward, else below it; always on screen.
    const above = centre.y - top > bottom - centre.y;
    const y = above ? top - 34 : bottom + 8;
    const width = Math.min(300, stage.w - 16);
    return {
      left: Math.max(8, Math.min(stage.w - width - 8, centre.x - width / 2)),
      top: Math.max(4, Math.min(stage.h - 30, y)),
      width,
      opacity: active ? v.open.get() : 0,
    };
  });

  return (
    <>
      <Animated.View aria-hidden pointerEvents="none" style={[styles.middle, { borderColor: palette.accent }, middle]}>
        <Text style={[styles.middleText, { color: palette.accent }]}>no word</Text>
      </Animated.View>
      <Animated.Text aria-hidden pointerEvents="none" style={[styles.question, { color: palette.accent }, question]} numberOfLines={1}>
        {VERDICTS[verdict].question}
      </Animated.Text>
      {words.map((word, i) => (
        <Chip key={word} word={word} index={i} dirIndex={index} values={v} palette={palette} />
      ))}
      <Animated.View aria-hidden pointerEvents="none" style={[styles.dot, { borderColor: palette.accent }, dot]} />
    </>
  );
}

type ChipProps = { word: string; index: number; dirIndex: number; values: Values; palette: Palette };

function Chip({ word, index, dirIndex, values: v, palette }: ChipProps) {
  const isNew = word === NEW_WORD;
  const box = useAnimatedStyle(() => {
    const active = v.dir.get() === dirIndex;
    const { chips, centre } = v.fan.get();
    const rect = chips[index];
    if (!active || !rect) return { opacity: 0, left: -999, top: -999 };
    // Each word comes out of the thumb a moment after the one before.
    const open = Math.max(0, Math.min(1, v.open.get() * 1.5 - index * 0.07));
    const on = v.hover.get() === index;
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    return {
      left: rect.x + (centre.x - cx) * (1 - open),
      top: rect.y + (centre.y - cy) * (1 - open),
      width: rect.w,
      height: rect.h,
      backgroundColor: on ? palette.accent : 'rgba(255,255,255,0.96)',
      opacity: Math.min(1, open * 1.4),
      // Two scales, not one product: an animation can't be multiplied (it comes out NaN,
      // which a browser ignores but iOS can't draw).
      transform: [{ scale: 0.5 + 0.5 * open }, { scale: withSpring(on ? 1.18 : 1, CHIP_SPRING) }],
    };
  });
  const text = useAnimatedStyle(() => ({
    color: v.dir.get() === dirIndex && v.hover.get() === index ? colors.paper : palette.accent,
  }));

  return (
    <Animated.View aria-hidden pointerEvents="none" style={[styles.chip, isNew && [styles.chipNew, { borderColor: palette.accent }], box]}>
      <Animated.Text style={[styles.chipText, { fontSize: word.length <= 6 ? 16 : word.length <= 8 ? 14 : 12 }, text]} numberOfLines={1}>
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
    shadowOpacity: 0.22,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 16 },
    elevation: 10,
  },
  cardText: { flex: 1, justifyContent: 'center', alignSelf: 'stretch' },
  behind: { position: 'absolute' },
  title: { fontFamily: fonts.heavy, color: colors.ink, textAlign: 'center', letterSpacing: -0.3 },
  artist: { fontFamily: fonts.medium, color: colors.soft, textAlign: 'center', marginTop: 2 },
  ghost: {
    position: 'absolute',
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.55)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.9)',
  },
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
  hintSpot: { position: 'absolute' },
  hint: { alignItems: 'center', gap: 2, width: 66 },
  hintText: { fontFamily: fonts.bold, fontSize: 12, textAlign: 'center' },
  middle: {
    position: 'absolute',
    width: NO_WORD_RADIUS * 2,
    height: NO_WORD_RADIUS * 2,
    borderRadius: NO_WORD_RADIUS,
    borderWidth: 2,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 12,
  },
  middleText: { fontFamily: fonts.bold, fontSize: 11 },
  dot: { position: 'absolute', width: 16, height: 16, borderRadius: 8, borderWidth: 3, backgroundColor: colors.paper },
  question: { position: 'absolute', fontFamily: fonts.heavy, fontSize: 18, textAlign: 'center' },
  chip: {
    position: 'absolute',
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    shadowColor: '#1B1035',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  chipNew: { borderWidth: 2, borderStyle: 'dashed' },
  chipText: { fontFamily: fonts.bold, fontSize: 16 },
  face: { flex: 1, backfaceVisibility: 'hidden' },
  backFace: { ...StyleSheet.absoluteFill },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 46 },
  brand: { fontFamily: fonts.display, fontSize: 24, letterSpacing: -0.6 },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, minHeight: 64 },
  middleBar: { flex: 1, alignItems: 'center', gap: 4 },
  what: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.6)' },
  whatText: { fontFamily: fonts.bold, fontSize: 13 },
  barButton: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.7)' },
  hidden: { opacity: 0 },
  pressed: { transform: [{ scale: 0.92 }] },
  notice: { alignSelf: 'stretch', fontFamily: fonts.medium, fontSize: 14, lineHeight: 19, color: colors.ink, textAlign: 'center', paddingHorizontal: 8 },
  problem: { color: colors.problem },
});
