import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Logo } from '@/components/Logo';
import { colors, fonts, type Palette } from '@/lib/theme';

/** The back of the card: what this prototype is for. */
export const MANIFESTO = {
  title: 'Your music app is guessing.',
  paragraphs: [
    'Every day you tell it things. You skip. You replay. You let it run while you make toast. From that, it decides who you are.',
    'A skip is a shrug, and the algorithm hears a verdict. Did you hate the song, or just the moment? The voice, or the fact that it’s 7am? It can’t ask, so it guesses. You get a playlist made by someone who has only ever watched you from across the room.',
    'The funny part: the dials already exist. Spotify scores every track for energy, danceability, even valence, which is how happy a song sounds, from 0 to 1. Developers can ask for more of it. You, the one actually listening, get a heart.',
    '4wen tests one idea: let people say why. One swipe, one word, your words.',
  ],
  small:
    'A prototype. Nothing plays, the songs are made up, and nothing leaves your phone. The words come from music-psychology research, Last.fm tags and Spotify’s own track data; the sources are in the code.',
};

export function About({ palette, bottomInset, onBack }: { palette: Palette; bottomInset: number; onBack: () => void }) {
  return (
    <View style={[styles.card, { marginBottom: bottomInset + 10 }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Logo size={64} palette={palette} />
        <Text style={[styles.title, { color: palette.accent }]} accessibilityRole="header">
          {MANIFESTO.title}
        </Text>
        {MANIFESTO.paragraphs.map((p) => (
          <Text key={p} style={styles.body}>
            {p}
          </Text>
        ))}
        <Text style={styles.small}>{MANIFESTO.small}</Text>
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        onPress={onBack}
        style={({ pressed }) => [styles.back, { backgroundColor: palette.accent }, pressed && styles.pressed]}
      >
        <Text style={styles.backText}>Back to the music</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    marginHorizontal: 12,
    marginTop: 8,
    borderRadius: 32,
    backgroundColor: colors.paper,
    overflow: 'hidden',
    shadowColor: '#1B1035',
    shadowOpacity: 0.22,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 16 },
    elevation: 10,
  },
  content: { padding: 24, paddingBottom: 12, gap: 14 },
  title: { fontFamily: fonts.heavy, fontSize: 30, lineHeight: 34, letterSpacing: -0.5, marginTop: 4 },
  body: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 24, color: colors.ink },
  small: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.soft, marginTop: 6 },
  back: { margin: 16, marginTop: 4, minHeight: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  backText: { fontFamily: fonts.bold, fontSize: 16, color: colors.paper },
  pressed: { transform: [{ scale: 0.97 }] },
});
