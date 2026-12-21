import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';

import { checkWord, MAX_WORD_LENGTH, VERDICTS } from '@/lib/tagging';
import { colors, fonts, type Palette } from '@/lib/theme';
import type { Verdict } from '@/lib/types';

type Props = {
  title: string;
  verdict: Verdict;
  palette: Palette;
  bottomInset: number;
  onWord: (word: string) => void;
  onClose: () => void;
};

/** Opens when you let go on "+ new". The answer is already saved, so closing it loses nothing. */
export function TypeWord({ title, verdict, palette, bottomInset, onWord, onClose }: Props) {
  const { question } = VERDICTS[verdict];
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');

  const submit = () => {
    const result = checkWord(text);
    if (result.ok) onWord(result.word);
    else setProblem(result.problem);
  };

  return (
    <Animated.View entering={SlideInDown.springify().damping(18)} style={[styles.panel, { paddingBottom: bottomInset + 16 }]}>
      <Text style={styles.song} numberOfLines={1}>{title}</Text>
      <Text style={styles.question} accessibilityRole="header">{question}</Text>
      <View style={styles.row}>
        <TextInput
          autoFocus
          accessibilityLabel={`${question} one word`}
          placeholder="one word"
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
          onSubmitEditing={submit}
          style={styles.input}
        />
        <Pressable accessibilityRole="button" onPress={submit} style={[styles.save, { backgroundColor: palette.accent }]}>
          <Text style={styles.saveText}>Save</Text>
        </Pressable>
      </View>
      {problem !== '' && <Text style={styles.problem} accessibilityRole="alert">{problem}</Text>}
      <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8} style={styles.skip}>
        <Text style={styles.skipText}>Skip</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.paper, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 22, paddingHorizontal: 16, shadowColor: '#1B1035', shadowOpacity: 0.2, shadowRadius: 24, shadowOffset: { width: 0, height: -6 }, elevation: 16 },
  song: { textAlign: 'center', fontFamily: fonts.medium, fontSize: 13, color: colors.soft, marginBottom: 2 },
  question: { textAlign: 'center', fontFamily: fonts.heavy, fontSize: 22, color: colors.ink, marginBottom: 14 },
  row: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, minHeight: 52, borderRadius: 16, borderWidth: 1, borderColor: colors.line, textAlign: 'center', fontFamily: fonts.medium, fontSize: 18, color: colors.ink },
  save: { minHeight: 52, borderRadius: 16, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: colors.paper, fontFamily: fonts.bold, fontSize: 16 },
  problem: { textAlign: 'center', fontFamily: fonts.medium, color: colors.problem, fontSize: 14, marginTop: 6 },
  skip: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 24, marginTop: 4 },
  skipText: { fontFamily: fonts.medium, fontSize: 15, color: colors.soft },
});
