import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Link } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, Animated, KeyboardAvoidingView, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Cover } from '@/components/Cover';
import { TypeWord } from '@/components/TypeWord';
import { useLibrary } from '@/lib/LibraryProvider';
import { chipAt, directionOf, DIRECTIONS, isCommitted, layoutCloud, type Point, type Rect, type Size } from '@/lib/swipe';
import { answer, cloudWords, currentSong, describe, setReason, upcomingSong, VERDICTS } from '@/lib/tagging';
import { colors, paletteFor, type Palette } from '@/lib/theme';
import type { LibraryState, Song, Verdict } from '@/lib/types';

const NEW_WORD = '+ new';
const CARD = { w: 220, h: 300, cover: 180 };
/** The card follows the finger at this rate, so it never covers the words ahead of it. */
const FOLLOW = 0.45;
const EXIT_MS = 220;
const MAX_WIDTH = 430;

type Drag = { verdict?: Verdict; words: string[]; chips: Rect[]; hover: number; committed: boolean };
type Notice = { text: string; before: LibraryState };
type Typing = { songId: string; title: string; verdict: Verdict };

const haptic = (kind: 'pick' | 'done') => {
  if (Platform.OS === 'web') return;
  const run = kind === 'pick' ? Haptics.selectionAsync() : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  run.catch(() => {});
};

/** What the gesture handlers read and write between renders. */
class Live {
  origin: Point = { x: 0, y: 0 };
  size: Size = { w: 0, h: 0 };
  start: Point = { x: 0, y: 0 };
  drag: Drag | null = null;
  busy = false;
  reduced = false;
  typing = false;
  commit: (verdict: Verdict, word?: string) => void = () => {};
  constructor(public state: LibraryState) {}
  /** Called after each render, so the handlers see the latest state. */
  sync(state: LibraryState, commit: (verdict: Verdict, word?: string) => void, typing: boolean) {
    this.state = state;
    this.commit = commit;
    this.typing = typing;
  }
}

const KEYS: Record<string, Verdict> = { ArrowUp: 'like', ArrowDown: 'dislike', ArrowRight: 'forWhen', ArrowLeft: 'notNow' };

export default function SwipeScreen() {
  const insets = useSafeAreaInsets();
  const stageWidth = Math.min(useWindowDimensions().width, MAX_WIDTH);
  const { state, ready, saveFailed, update } = useLibrary();
  const [drag, setDrag] = useState<Drag | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [typing, setTyping] = useState<Typing | null>(null);
  const [pan] = useState(() => new Animated.ValueXY());

  const stage = useRef<ComponentRef<typeof View>>(null);
  const live = useRef(new Live(state));

  const song = currentSong(state);
  const upcoming = upcomingSong(state);
  const palette = paletteFor(song?.id ?? '4wen');

  const commit = (verdict: Verdict, word?: string) => {
    if (!song || live.current.busy) return;
    live.current.busy = true;
    haptic('done');
    const before = state;
    const typed = word === NEW_WORD;
    const chosen = typed ? undefined : word;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      update((s) => answer(s, verdict, new Date().toISOString(), chosen));
      pan.setValue({ x: 0, y: 0 });
      live.current.busy = false;
      setNotice({ text: `${song.title}: ${describe(verdict, chosen)}`, before });
      setTyping(typed ? { songId: song.id, title: song.title, verdict } : null);
    };
    const away = DIRECTIONS[verdict];
    if (live.current.reduced) return finish();
    Animated.timing(pan, {
      toValue: { x: away.x * 900, y: away.y * 1400 },
      duration: EXIT_MS,
      useNativeDriver: false,
    }).start(finish);
    // Browsers pause animations in background tabs, so don't wait on the animation alone.
    setTimeout(finish, EXIT_MS + 100);
  };

  useEffect(() => {
    live.current.sync(state, commit, typing !== null);
  });

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => (live.current.reduced = reduced));
    if (Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => {
      const verdict = KEYS[event.key];
      if (!verdict || live.current.typing) return;
      event.preventDefault();
      live.current.commit(verdict);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // The handlers read `live` only while a gesture runs, never during render.
  // eslint-disable-next-line react-hooks/refs
  const [responder] = useState(() => {
    const reset = () => {
      live.current.drag = null;
      setDrag(null);
    };
    const snapBack = () => {
      reset();
      Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false, friction: 6 }).start();
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => !live.current.busy,
      onMoveShouldSetPanResponder: () => !live.current.busy,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => {
        const { origin } = live.current;
        live.current.start = { x: event.nativeEvent.pageX - origin.x, y: event.nativeEvent.pageY - origin.y };
        live.current.drag = { words: [], chips: [], hover: -1, committed: false };
        setDrag(live.current.drag);
      },
      onPanResponderMove: (_event, g) => {
        const prev = live.current.drag;
        if (!prev) return;
        pan.setValue({ x: g.dx, y: g.dy });
        const { start, size } = live.current;
        const finger = { x: start.x + g.dx, y: start.y + g.dy };
        const verdict = directionOf(prev.verdict, g.dx, g.dy, chipAt(prev.chips, finger) >= 0);
        let { words, chips } = prev;
        if (verdict !== prev.verdict) {
          words = verdict ? [...cloudWords(live.current.state, verdict), NEW_WORD] : [];
          chips = verdict ? layoutCloud(verdict, start, words.length, size) : [];
        }
        const hover = chipAt(chips, finger);
        const committed = hover >= 0 || isCommitted(verdict, g.dx, g.dy);
        if (verdict === prev.verdict && hover === prev.hover && committed === prev.committed) return;
        if (hover >= 0 && hover !== prev.hover) haptic('pick');
        live.current.drag = { verdict, words, chips, hover, committed };
        setDrag(live.current.drag);
      },
      onPanResponderRelease: () => {
        const last = live.current.drag;
        if (!last?.verdict || !last.committed) return snapBack();
        reset();
        live.current.commit(last.verdict, last.hover >= 0 ? last.words[last.hover] : undefined);
      },
      onPanResponderTerminate: snapBack,
    });
  });

  const measure = () =>
    stage.current?.measureInWindow((x, y, w, h) => {
      live.current.origin = { x, y };
      live.current.size = { w, h };
    });

  const undo = () => {
    if (!notice) return;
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

  if (!ready || !song) return <View style={[styles.screen, { backgroundColor: palette.wash }]} />;

  const hint = (verdict: Verdict, icon: keyof typeof Ionicons.glyphMap, style: object) => {
    const active = drag?.verdict === verdict;
    return (
      <View style={[styles.hint, style]} importantForAccessibility="no-hide-descendants">
        <Ionicons name={icon} size={18} color={active ? palette.accent : colors.soft} />
        <Text style={[styles.hintText, active && { color: palette.accent, fontWeight: '800' }]}>{VERDICTS[verdict].label}</Text>
      </View>
    );
  };

  const rotate = pan.x.interpolate({ inputRange: [-300, 0, 300], outputRange: ['-12deg', '0deg', '12deg'] });
  const box = drag?.chips.length
    ? {
        left: Math.min(...drag.chips.map((r) => r.x)),
        right: Math.max(...drag.chips.map((r) => r.x + r.w)),
        top: Math.min(...drag.chips.map((r) => r.y)),
      }
    : null;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.screen, { backgroundColor: palette.wash, paddingTop: insets.top }]}
    >
      <View ref={stage} onLayout={measure} style={styles.column}>
        <View style={styles.deck}>
          {hint('like', 'arrow-up', styles.hintUp)}
          <View style={styles.middle}>
            {hint('notNow', 'arrow-back', styles.hintSide)}
            <View style={styles.cardSpot}>
              {upcoming && <Card song={upcoming} palette={paletteFor(upcoming.id)} style={styles.behind} />}
              <Animated.View
                {...responder.panHandlers}
                accessible
                accessibilityLabel={`${song.title} by ${song.artist}`}
                accessibilityHint="Swipe up to like, down to dislike, right for a moment it fits, left for not now"
                accessibilityActions={(Object.keys(VERDICTS) as Verdict[]).map((v) => ({ name: v, label: VERDICTS[v].label }))}
                onAccessibilityAction={(event) => commit(event.nativeEvent.actionName as Verdict)}
                style={[
                  styles.grab,
                  { transform: [{ translateX: Animated.multiply(pan.x, FOLLOW) }, { translateY: Animated.multiply(pan.y, FOLLOW) }, { rotate }] },
                ]}
              >
                <Card song={song} palette={palette} stamp={drag?.committed ? drag.verdict : undefined} />
              </Animated.View>
            </View>
            {hint('forWhen', 'arrow-forward', styles.hintSide)}
          </View>
          {hint('dislike', 'arrow-down', styles.hintDown)}
        </View>

        <View style={[styles.bar, { paddingBottom: insets.bottom + 8 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Undo"
            disabled={!notice}
            onPress={undo}
            style={[styles.barButton, !notice && styles.hidden]}
          >
            <Ionicons name="arrow-undo" size={24} color={palette.accent} />
          </Pressable>
          <Text style={[styles.notice, saveFailed && styles.problem]} numberOfLines={2} accessibilityLiveRegion="polite">
            {saveFailed
              ? 'Your tags aren’t being saved on this device.'
              : (notice?.text ?? 'Swipe the song. Slide onto a word to say why.')}
          </Text>
          <Link href="/tags" asChild>
            <Pressable accessibilityRole="link" accessibilityLabel="Your tags" style={styles.barButton}>
              <Ionicons name="list" size={24} color={palette.accent} />
            </Pressable>
          </Link>
        </View>

        {drag?.verdict && box && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Text
              style={[
                styles.question,
                { left: Math.max(8, Math.min(stageWidth - 228, (box.left + box.right) / 2 - 110)), top: box.top - 30, color: palette.accent },
              ]}
              numberOfLines={1}
            >
              {VERDICTS[drag.verdict].question}
            </Text>
            {drag.chips.map((rect, i) => {
              const on = i === drag.hover;
              const isNew = drag.words[i] === NEW_WORD;
              return (
                <View
                  key={drag.words[i]}
                  style={[
                    styles.chip,
                    { left: rect.x, top: rect.y, width: rect.w, height: rect.h, borderColor: palette.accent },
                    isNew && styles.chipNew,
                    on && { backgroundColor: palette.accent, transform: [{ scale: 1.12 }] },
                  ]}
                >
                  <Text style={[styles.chipText, { color: on ? colors.paper : palette.accent }]} numberOfLines={1}>
                    {drag.words[i]}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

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

function Card({ song, palette, stamp, style }: { song: Song; palette: Palette; stamp?: Verdict; style?: object }) {
  return (
    <View style={[styles.card, style]}>
      <Cover songId={song.id} size={CARD.cover} />
      <Text style={styles.title} numberOfLines={2} maxFontSizeMultiplier={1.2}>{song.title}</Text>
      <Text style={styles.artist} numberOfLines={1} maxFontSizeMultiplier={1.2}>{song.artist}</Text>
      {stamp && (
        <View style={[styles.stamp, { borderColor: palette.accent }]}>
          <Text style={[styles.stampText, { color: palette.accent }]}>{VERDICTS[stamp].label}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  column: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', overflow: 'hidden' },
  deck: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  middle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: 14 },
  cardSpot: { width: CARD.w, height: CARD.h },
  grab: { position: 'absolute', inset: 0, cursor: 'grab', userSelect: 'none' } as object,
  card: { width: CARD.w, height: CARD.h, borderRadius: 28, backgroundColor: colors.paper, padding: 20, alignItems: 'center', shadowColor: colors.ink, shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
  behind: { position: 'absolute', transform: [{ translateY: 22 }, { scale: 0.92 }], opacity: 0.55 },
  title: { fontSize: 18, lineHeight: 22, fontWeight: '700', color: colors.ink, textAlign: 'center', marginTop: 12 },
  artist: { fontSize: 14, color: colors.soft, textAlign: 'center', marginTop: 2 },
  stamp: { position: 'absolute', top: 92, alignSelf: 'center', borderWidth: 3, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: colors.paper, transform: [{ rotate: '-8deg' }] },
  stampText: { fontSize: 22, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1 },
  hint: { alignItems: 'center', gap: 2 },
  hintUp: {},
  hintDown: {},
  hintSide: { width: 64 },
  hintText: { fontSize: 13, fontWeight: '600', color: colors.soft, textAlign: 'center' },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, minHeight: 64 },
  barButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  hidden: { opacity: 0 },
  notice: { flex: 1, fontSize: 14, lineHeight: 19, color: colors.ink, textAlign: 'center' },
  problem: { color: colors.problem },
  question: { position: 'absolute', width: 220, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  chip: { position: 'absolute', borderRadius: 23, borderWidth: 2, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  chipNew: { borderStyle: 'dashed' },
  chipText: { fontSize: 16, fontWeight: '700' },
});
