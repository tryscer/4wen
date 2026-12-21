import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Link, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Cover } from '@/components/Cover';
import { VerdictButton } from '@/components/VerdictButton';
import { WhyPanel } from '@/components/WhyPanel';
import { isDemoSong } from '@/lib/demoSongs';
import { useLibrary } from '@/lib/LibraryProvider';
import { openInAppleMusic } from '@/lib/openInAppleMusic';
import { currentSong, describe, nextSong, setReason, tapVerdict, VERDICTS } from '@/lib/tagging';
import { colors, paletteFor, type Palette } from '@/lib/theme';
import type { LibraryState, Song, Verdict } from '@/lib/types';

const buzz = () => {
  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

function HeaderLink({ href, icon, label, palette }: { href: Href; icon: 'add' | 'list'; label: string; palette: Palette }) {
  return (
    <Link href={href} asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={label} style={styles.headerLink}>
        <Ionicons name={icon} size={26} color={palette.accent} />
      </Pressable>
    </Link>
  );
}

export default function TagScreen() {
  const insets = useSafeAreaInsets();
  const { state, ready, saveFailed, update } = useLibrary();
  const [asking, setAsking] = useState<{ id: number; song: Song; verdict: Verdict } | null>(null);
  const [notice, setNotice] = useState<{ text: string; before: LibraryState } | null>(null);
  const [openFailed, setOpenFailed] = useState(false);
  const askId = useRef(0);

  const song = currentSong(state);
  const palette = paletteFor(song?.id ?? '4wen');

  const tap = (verdict: Verdict) => {
    if (!song) return;
    buzz();
    const result = tapVerdict(state, verdict, new Date().toISOString());
    update(() => result.state);
    if (result.removed) {
      setAsking(null);
      setNotice(null);
      return;
    }
    setNotice({ text: `${VERDICTS[verdict].done}: ${song.title}`, before: state });
    askId.current += 1;
    setAsking({ id: askId.current, song, verdict });
  };

  const explain = (word: string) => {
    if (!asking) return;
    buzz();
    update((s) => setReason(s, asking.song.id, asking.verdict, word));
    setNotice((n) => n && { ...n, text: `${describe(asking.verdict, word)}: ${asking.song.title}` });
    setAsking(null);
  };

  const undo = () => {
    if (!notice) return;
    update(() => notice.before);
    setNotice(null);
    setAsking(null);
  };

  const listen = () => {
    if (!song) return;
    setOpenFailed(false);
    openInAppleMusic(song).catch(() => setOpenFailed(true));
  };

  const skip = () => {
    update(nextSong);
    setNotice(null);
    setAsking(null);
  };

  if (!ready) return <View style={[styles.screen, { backgroundColor: palette.wash }]} />;

  const answers = song ? (state.answers[song.id] ?? {}) : {};
  const button = (verdict: Verdict) => (
    <VerdictButton verdict={verdict} answer={answers[verdict]} palette={palette} onPress={() => tap(verdict)} />
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.screen, { backgroundColor: palette.wash, paddingTop: insets.top }]}
    >
      <View style={styles.column}>
        <View style={styles.header}>
          <HeaderLink href="/tags" icon="list" label="Your tags" palette={palette} />
          <HeaderLink href="/add" icon="add" label="Add songs" palette={palette} />
        </View>

        {!song ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Start with a song you love</Text>
            <Text style={styles.emptyText}>Add about 20 songs you know well, then tell 4wen what you think of them.</Text>
            <Link href="/add" asChild>
              <Pressable accessibilityRole="link" style={[styles.emptyButton, { backgroundColor: palette.accent }]}>
                <Text style={styles.emptyButtonText}>Add songs</Text>
              </Pressable>
            </Link>
          </View>
        ) : (
          <View style={[styles.stage, { paddingBottom: insets.bottom + 12 }]}>
            <View style={styles.notice} accessibilityLiveRegion="polite">
              {saveFailed ? (
                <Text style={styles.problem}>Your tags aren’t being saved on this device.</Text>
              ) : openFailed ? (
                <Text style={styles.problem}>Apple Music didn’t open. Try again.</Text>
              ) : notice ? (
                <>
                  <Text style={styles.noticeText} numberOfLines={2}>{notice.text}</Text>
                  <Pressable accessibilityRole="button" onPress={undo} hitSlop={12}>
                    <Text style={[styles.undo, { color: palette.accent }]}>Undo</Text>
                  </Pressable>
                </>
              ) : null}
            </View>

            {button('like')}
            <View style={styles.middle}>
              {button('notNow')}
              <View style={styles.card}>
                {isDemoSong(song) ? (
                  <Cover songId={song.id} size={132} />
                ) : (
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel={`Listen to ${song.title} in Apple Music`}
                    onPress={listen}
                    style={({ pressed }) => pressed && styles.coverPressed}
                  >
                    <Cover songId={song.id} size={132} />
                    <View style={styles.play}>
                      <Ionicons name="play" size={20} color={palette.accent} style={styles.playIcon} />
                    </View>
                  </Pressable>
                )}
                <Text style={styles.title} numberOfLines={2} maxFontSizeMultiplier={1.2}>{song.title}</Text>
                <Text style={styles.artist} numberOfLines={1} maxFontSizeMultiplier={1.2}>{song.artist}</Text>
              </View>
              {button('forWhen')}
            </View>
            {button('dislike')}

            <Pressable accessibilityRole="button" onPress={skip} style={styles.next}>
              <Text style={[styles.nextText, { color: palette.accent }]}>Next song</Text>
            </Pressable>
          </View>
        )}

        {asking && (
          <WhyPanel
            key={asking.id}
            song={asking.song}
            verdict={asking.verdict}
            words={state.words[VERDICTS[asking.verdict].wordSet]}
            palette={palette}
            bottomInset={insets.bottom}
            onWord={explain}
            onClose={() => setAsking(null)}
          />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  column: { flex: 1, width: '100%', maxWidth: 430, alignSelf: 'center', overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8 },
  headerLink: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  middle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginVertical: 12 },
  card: { width: 156, height: 216, borderRadius: 24, backgroundColor: colors.paper, padding: 12, alignItems: 'center' },
  coverPressed: { opacity: 0.8 },
  play: { position: 'absolute', right: 8, bottom: 8, width: 40, height: 40, borderRadius: 20, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  playIcon: { marginLeft: 3 },
  title: { fontSize: 16, lineHeight: 19, fontWeight: '700', color: colors.ink, textAlign: 'center', marginTop: 8 },
  artist: { fontSize: 13, color: colors.soft, textAlign: 'center', marginTop: 2 },
  notice: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8, paddingHorizontal: 32 },
  noticeText: { fontSize: 16, color: colors.ink, textAlign: 'center' },
  undo: { fontSize: 16, fontWeight: '700' },
  problem: { fontSize: 15, color: colors.problem, textAlign: 'center' },
  next: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 24, marginTop: 20 },
  nextText: { fontSize: 15, fontWeight: '600' },
  empty: { flex: 1, justifyContent: 'center', padding: 32, gap: 12 },
  emptyTitle: { fontSize: 32, lineHeight: 36, fontWeight: '800', color: colors.ink },
  emptyText: { fontSize: 17, lineHeight: 25, color: colors.soft },
  emptyButton: { minHeight: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  emptyButtonText: { color: colors.paper, fontSize: 17, fontWeight: '700' },
});
