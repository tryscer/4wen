import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { checkWord, MAX_WORD_LENGTH, VERDICTS } from '@/lib/tagging';
import { colors, type Palette } from '@/lib/theme';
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
    <View style={[styles.panel, { paddingBottom: bottomInset + 16 }]}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.paper, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 20, paddingHorizontal: 16 },
  song: { textAlign: 'center', fontSize: 13, color: colors.soft, marginBottom: 2 },
  question: { textAlign: 'center', fontSize: 20, fontWeight: '700', color: colors.ink, marginBottom: 14 },
  row: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, minHeight: 52, borderRadius: 16, borderWidth: 1, borderColor: colors.line, textAlign: 'center', fontSize: 17, color: colors.ink },
  save: { minHeight: 52, borderRadius: 16, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: colors.paper, fontSize: 16, fontWeight: '700' },
  problem: { textAlign: 'center', color: colors.problem, fontSize: 14, marginTop: 6 },
  skip: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 24, marginTop: 4 },
  skipText: { fontSize: 15, color: colors.soft },
});
