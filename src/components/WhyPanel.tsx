import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { checkWord, MAX_WORD_LENGTH, VERDICTS } from '@/lib/tagging';
import { colors, type Palette } from '@/lib/theme';
import type { Song, Verdict } from '@/lib/types';

const LEAVES_AFTER_MS = 7000;

type Props = {
  song: Song;
  verdict: Verdict;
  words: string[];
  palette: Palette;
  bottomInset: number;
  onWord: (word: string) => void;
  onClose: () => void;
};

/** Asks why, once, after the answer is already saved. Ignoring it is fine: it leaves on its own. */
export function WhyPanel({ song, verdict, words, palette, bottomInset, onWord, onClose }: Props) {
  const { question, skips } = VERDICTS[verdict];
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');
  const [staying, setStaying] = useState(false);
  const [enter] = useState(() => new Animated.Value(0));

  useEffect(() => {
    // On the web this always reports true, so it would keep the panel open for everyone.
    if (Platform.OS !== 'web') AccessibilityInfo.isScreenReaderEnabled().then((on) => on && setStaying(true));
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (reduced) enter.setValue(1);
      else Animated.timing(enter, { toValue: 1, duration: 180, useNativeDriver: Platform.OS !== 'web' }).start();
    });
  }, [enter]);

  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (staying) return;
    const timer = setTimeout(() => close.current(), LEAVES_AFTER_MS);
    return () => clearTimeout(timer);
  }, [staying]);

  const submit = () => {
    const result = checkWord(text);
    if (result.ok) onWord(result.word);
    else setProblem(result.problem);
  };

  return (
    <Animated.View
      style={[
        styles.panel,
        { paddingBottom: bottomInset + 16, opacity: enter },
        { transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }] },
      ]}
    >
      {skips && (
        <Text style={styles.song} numberOfLines={1}>
          {song.title}
        </Text>
      )}
      <Text style={styles.question} accessibilityRole="header">
        {question}
      </Text>
      <View style={styles.words}>
        {words.slice(0, 3).map((word) => (
          <Pressable
            key={word}
            accessibilityRole="button"
            onPress={() => onWord(word)}
            style={({ pressed }) => [styles.word, { backgroundColor: palette.wash }, pressed && styles.pressed]}
          >
            <Text style={[styles.wordText, { color: palette.accent }]} numberOfLines={1}>
              {word}
            </Text>
          </Pressable>
        ))}
      </View>
      <TextInput
        accessibilityLabel={`${question} your own word`}
        placeholder="or your own word"
        placeholderTextColor={colors.soft}
        value={text}
        maxLength={MAX_WORD_LENGTH + 2}
        autoCapitalize="none"
        returnKeyType="done"
        submitBehavior="submit"
        onFocus={() => setStaying(true)}
        onChangeText={(value) => {
          setStaying(true);
          setText(value);
          setProblem('');
        }}
        onSubmitEditing={submit}
        style={styles.input}
      />
      {problem !== '' && (
        <Text style={styles.problem} accessibilityRole="alert">
          {problem}
        </Text>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.paper, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 20, paddingHorizontal: 16 },
  song: { textAlign: 'center', fontSize: 13, color: colors.soft, marginBottom: 2 },
  question: { textAlign: 'center', fontSize: 20, fontWeight: '700', color: colors.ink },
  words: { flexDirection: 'row', gap: 8, marginTop: 14, marginBottom: 10 },
  word: { flex: 1, minHeight: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  wordText: { fontSize: 16, fontWeight: '600' },
  pressed: { transform: [{ scale: 0.95 }] },
  input: { minHeight: 52, borderRadius: 16, borderWidth: 1, borderColor: colors.line, textAlign: 'center', fontSize: 16, color: colors.ink },
  problem: { textAlign: 'center', color: colors.problem, fontSize: 14, marginTop: 6 },
});
