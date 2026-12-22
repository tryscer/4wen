import { BlurView } from 'expo-blur';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Logo } from '@/components/Logo';
import { FEEDBACK_EMAIL } from '@/lib/config';
import { colors, fonts, type Palette } from '@/lib/theme';

const SPOTIFY_AUDIO_FEATURES = 'https://developer.spotify.com/business/documentation/web-api/reference/get-audio-features';

/** The back of the card: what this prototype is for, and a box for feedback. */
export function About({ palette, bottomInset, onBack }: { palette: Palette; bottomInset: number; onBack: () => void }) {
  const [thoughts, setThoughts] = useState('');
  const send = () => {
    const url = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent('4wen feedback')}&body=${encodeURIComponent(thoughts)}`;
    Linking.openURL(url).catch(() => {});
  };

  return (
    <View style={[styles.card, { marginBottom: bottomInset + 10 }]}>
      {/* Frosted glass: the song's drifting colours show through, softened. */}
      <BlurView intensity={40} tint="light" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, styles.glass]} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Logo size={60} palette={palette} />
        <Text style={[styles.title, { color: palette.accent }]} accessibilityRole="header">
          4wen (POC) - More Control Over Your Music
        </Text>
        <Text style={styles.body}>
          Our music apps promise to learn our taste and serve us the music we like. So why does it feel they can’t? Maybe because
          they don’t ask us for enough input.{' '}
          <Text accessibilityRole="link" onPress={() => Linking.openURL(SPOTIFY_AUDIO_FEATURES)} style={[styles.link, { color: palette.accent }]}>
            Behind the scenes
          </Text>{' '}
          they know an awful lot about every song (and us) but this information lies hidden somewhere in the bowels of an opaque
          algorithm. We are almost mute in the face of the dark algo: all we can say is that we like a song, or not.
        </Text>
        <Text style={styles.body}>
          This POC asks: what if there was a fun way to tell music apps a lot more about us? About why, and even when, we like our
          music? Play around. If you like, share your thoughts.
        </Text>
        <View style={styles.form}>
          <TextInput
            accessibilityLabel="Your thoughts"
            placeholder="Your thoughts"
            placeholderTextColor={colors.soft}
            value={thoughts}
            onChangeText={setThoughts}
            multiline
            style={styles.input}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Opens your email app with your message"
            disabled={!thoughts.trim()}
            onPress={send}
            style={({ pressed }) => [styles.chip, styles.send, !thoughts.trim() && styles.off, pressed && styles.pressed]}
          >
            <Text style={[styles.sendText, { color: palette.accent }]}>Send</Text>
          </Pressable>
        </View>
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        onPress={onBack}
        style={({ pressed }) => [styles.chip, styles.back, { backgroundColor: palette.accent }, pressed && styles.pressed]}
      >
        <Text style={styles.backText}>Back to the music</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  // The same rounded corners, white edge and shadow as the song card, but see-through.
  card: {
    flex: 1,
    marginHorizontal: 12,
    marginTop: 8,
    borderRadius: 34,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.75)',
    shadowColor: '#1B1035',
    shadowOpacity: 0.18,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 16 },
    elevation: 10,
  },
  glass: { backgroundColor: 'rgba(255,255,255,0.42)' },
  content: { padding: 26, paddingBottom: 14, gap: 18 },
  title: { fontFamily: fonts.heavy, fontSize: 27, lineHeight: 35, letterSpacing: -0.4, marginTop: 4 },
  body: { fontFamily: fonts.medium, fontSize: 20, lineHeight: 30, color: colors.ink },
  link: { fontFamily: fonts.bold, textDecorationLine: 'underline' },
  form: { gap: 12, marginTop: 2 },
  input: {
    minHeight: 110,
    borderRadius: 22,
    padding: 16,
    backgroundColor: 'rgba(255,255,255,0.8)',
    fontFamily: fonts.medium,
    fontSize: 18,
    color: colors.ink,
    textAlignVertical: 'top',
  },
  // Buttons look like the words in the fan.
  chip: {
    minHeight: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 26,
    shadowColor: '#1B1035',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  send: { alignSelf: 'flex-end', backgroundColor: 'rgba(255,255,255,0.96)' },
  sendText: { fontFamily: fonts.bold, fontSize: 17 },
  off: { opacity: 0.45 },
  back: { margin: 16, marginTop: 6 },
  backText: { fontFamily: fonts.bold, fontSize: 18, color: colors.paper },
  pressed: { transform: [{ scale: 0.96 }] },
});
