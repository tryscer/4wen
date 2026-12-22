import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, LinearTransition, SlideInDown, SlideOutDown } from 'react-native-reanimated';

import { checkWord, MAX_WORD_LENGTH, suggestions, VERDICTS } from '@/lib/tagging';
import { colors, fonts, type Palette } from '@/lib/theme';
import type { LibraryState, Verdict } from '@/lib/types';

type Props = {
  verdict: Verdict;
  state: LibraryState;
  inFan: string[];
  palette: Palette;
  bottomInset: number;
  onSave: (word: string) => void;
  onSkip: () => void;
  onCancel: () => void;
};

/**
 * Opens when you let go on "+ new". The song waits above, nothing is answered yet:
 * Save answers with your word, "No word" answers without one, Cancel puts the song back.
 * As you type it suggests your earlier words and some starters.
 */
export function TypeWord({ verdict, state, inFan, palette, bottomInset, onSave, onSkip, onCancel }: Props) {
  const { question, wordSet, label } = VERDICTS[verdict];
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');
  const offered = suggestions(state, wordSet, text, inFan);

  const submit = (value = text) => {
    const result = checkWord(value);
    if (result.ok) onSave(result.word);
    else setProblem(result.problem);
  };

  return (
    <Animated.View
      entering={SlideInDown.springify().damping(18)}
      exiting={SlideOutDown.duration(180)}
      style={[styles.panel, { paddingBottom: bottomInset + 12 }]}
    >
      <View style={styles.top}>
        <Text style={[styles.badge, { color: palette.accent, backgroundColor: palette.top }]}>{label}</Text>
        <Pressable accessibilityRole="button" onPress={onCancel} hitSlop={10}>
          <Text style={styles.cancel}>Cancel</Text>
        </Pressable>
      </View>
      <Text style={styles.question} accessibilityRole="header">{question}</Text>
      <View style={styles.row}>
        <TextInput
          autoFocus
          accessibilityLabel={`${question} one word`}
          placeholder="your word"
          placeholderTextColor={colors.soft}
          value={text}
          maxLength={MAX_WORD_LENGTH + 2}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          submitBehavior="submit"
          onChangeText={(value) => {
            setText(value);
            setProblem('');
          }}
          onSubmitEditing={() => submit()}
          style={[styles.input, { borderColor: palette.accent }]}
        />
        <Pressable
          accessibilityRole="button"
          onPress={() => submit()}
          style={({ pressed }) => [styles.save, { backgroundColor: palette.accent }, pressed && styles.pressed]}
        >
          <Text style={styles.saveText}>Save</Text>
        </Pressable>
      </View>
      {problem !== '' && <Text style={styles.problem} accessibilityRole="alert">{problem}</Text>}
      <Animated.View layout={LinearTransition.duration(160)} style={styles.suggestions}>
        {offered.map((word) => (
          <Animated.View key={word} entering={FadeIn.duration(140)}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Use ${word}`}
              onPress={() => onSave(word)}
              style={({ pressed }) => [styles.suggestion, { borderColor: palette.bottom }, pressed && styles.pressed]}
            >
              <Text style={[styles.suggestionText, { color: palette.accent }]}>{word}</Text>
            </Pressable>
          </Animated.View>
        ))}
      </Animated.View>
      <View style={styles.bottom}>
        <Pressable accessibilityRole="button" onPress={onSkip} hitSlop={8}>
          <Text style={styles.quiet}>Answer without a word</Text>
        </Pressable>
        <Link href="/words" asChild>
          <Pressable accessibilityRole="link" onPress={onCancel} hitSlop={8}>
            <Text style={[styles.quiet, { color: palette.accent }]}>Edit your words</Text>
          </Pressable>
        </Link>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.paper,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 16,
    paddingHorizontal: 18,
    shadowColor: '#1B1035',
    shadowOpacity: 0.22,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: -6 },
    elevation: 16,
  },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: { fontFamily: fonts.bold, fontSize: 13, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, overflow: 'hidden' },
  cancel: { fontFamily: fonts.medium, fontSize: 15, color: colors.soft },
  question: { fontFamily: fonts.heavy, fontSize: 26, color: colors.ink, marginTop: 10, marginBottom: 12 },
  row: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, minHeight: 54, borderRadius: 18, borderWidth: 2, paddingHorizontal: 16, fontFamily: fonts.bold, fontSize: 19, color: colors.ink },
  save: { minHeight: 54, borderRadius: 18, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: colors.paper, fontFamily: fonts.bold, fontSize: 16 },
  pressed: { transform: [{ scale: 0.95 }] },
  problem: { fontFamily: fonts.medium, color: colors.problem, fontSize: 14, marginTop: 6 },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14, minHeight: 40 },
  suggestion: { borderWidth: 1.5, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 },
  suggestionText: { fontFamily: fonts.bold, fontSize: 15 },
  bottom: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16, minHeight: 32, alignItems: 'center' },
  quiet: { fontFamily: fonts.medium, fontSize: 14, color: colors.soft },
});
