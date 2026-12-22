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
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Logo size={56} palette={palette} />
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
            style={[styles.input, { borderColor: palette.accent }]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Opens your email app with your message"
            disabled={!thoughts.trim()}
            onPress={send}
            style={({ pressed }) => [styles.send, { borderColor: palette.accent }, !thoughts.trim() && styles.off, pressed && styles.pressed]}
          >
            <Text style={[styles.sendText, { color: palette.accent }]}>Send</Text>
          </Pressable>
        </View>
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
  title: { fontFamily: fonts.heavy, fontSize: 26, lineHeight: 31, letterSpacing: -0.5, marginTop: 4 },
  body: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 24, color: colors.ink },
  link: { fontFamily: fonts.bold, textDecorationLine: 'underline' },
  form: { gap: 10, marginTop: 2 },
  input: { minHeight: 96, borderWidth: 2, borderRadius: 18, padding: 14, fontFamily: fonts.regular, fontSize: 16, color: colors.ink, textAlignVertical: 'top' },
  send: { alignSelf: 'flex-end', minHeight: 44, paddingHorizontal: 22, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  sendText: { fontFamily: fonts.bold, fontSize: 15 },
  off: { opacity: 0.4 },
  back: { margin: 16, marginTop: 4, minHeight: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  backText: { fontFamily: fonts.bold, fontSize: 16, color: colors.paper },
  pressed: { transform: [{ scale: 0.97 }] },
});
