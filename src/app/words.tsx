import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';

import { useLibrary } from '@/lib/LibraryProvider';
import { addWords, checkWord, CLOUD_WORDS, MAX_WORD_LENGTH, removeWord, STARTERS } from '@/lib/tagging';
import { colors, fonts } from '@/lib/theme';
import type { WordSet } from '@/lib/types';

const SETS: { set: WordSet; title: string; hint: string }[] = [
  { set: 'part', title: 'What gets me is the… / What ruins it is the…', hint: 'For Like and Dislike' },
  { set: 'moment', title: 'For when I’m… / Not when I’m…', hint: 'For For when and Not now' },
];

/** Every word you can pick, grouped by the questions they answer. Add your own, remove the ones you never use. */
export default function WordsScreen() {
  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.lead}>
        The first {CLOUD_WORDS} words in each group open in the fan when you swipe. Words you add go first.
      </Text>
      {SETS.map((group) => (
        <Group key={group.set} {...group} />
      ))}
    </ScrollView>
  );
}

function Group({ set, title, hint }: { set: WordSet; title: string; hint: string }) {
  const { state, update } = useLibrary();
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');
  const words = state.words[set];
  const starters = STARTERS[set].filter((w) => !words.includes(w)).slice(0, 12);

  // Several words at once are fine: "bass, drums synth" adds three.
  const submit = () => {
    const parts = text.split(/[\s,]+/).filter(Boolean);
    if (parts.length === 0) return setProblem('Type a word first');
    const checked = parts.map(checkWord);
    const bad = checked.find((c) => !c.ok);
    if (bad && !bad.ok) return setProblem(bad.problem);
    update((s) => addWords(s, set, checked.map((c) => (c.ok ? c.word : ''))));
    setText('');
    setProblem('');
  };

  return (
    <View style={styles.group}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.hint}>{hint}</Text>
      <View style={styles.row}>
        <TextInput
          accessibilityLabel={`Add words to ${title}`}
          placeholder="add words"
          placeholderTextColor={colors.soft}
          value={text}
          maxLength={MAX_WORD_LENGTH * 4}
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
        <Pressable accessibilityRole="button" onPress={submit} style={({ pressed }) => [styles.add, pressed && styles.pressed]}>
          <Text style={styles.addText}>Add</Text>
        </Pressable>
      </View>
      {problem !== '' && <Text style={styles.problem} accessibilityRole="alert">{problem}</Text>}

      <Animated.View layout={LinearTransition.duration(180)} style={styles.chips}>
        {words.map((word, i) => {
          const inFan = i < CLOUD_WORDS;
          return (
            <Animated.View key={word} entering={FadeIn} exiting={FadeOut} layout={LinearTransition.duration(180)} style={[styles.chip, inFan ? styles.chipFan : styles.chipRest]}>
              <Text style={[styles.chipText, inFan && styles.chipTextFan]}>{word}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${word}`} hitSlop={10} onPress={() => update((s) => removeWord(s, set, word))}>
                <Ionicons name="close" size={16} color={inFan ? colors.paper : colors.soft} />
              </Pressable>
            </Animated.View>
          );
        })}
      </Animated.View>

      {starters.length > 0 && (
        <>
          <Text style={styles.subhead}>Ideas, tap to add</Text>
          <View style={styles.chips}>
            {starters.map((word) => (
              <Pressable
                key={word}
                accessibilityRole="button"
                accessibilityLabel={`Add ${word}`}
                onPress={() => update((s) => addWords(s, set, [word]))}
                style={({ pressed }) => [styles.chip, styles.idea, pressed && styles.pressed]}
              >
                <Ionicons name="add" size={15} color={colors.soft} />
                <Text style={styles.ideaText}>{word}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: 60, width: '100%', maxWidth: 560, alignSelf: 'center', gap: 28 },
  lead: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: colors.soft },
  group: { gap: 8 },
  title: { fontFamily: fonts.heavy, fontSize: 19, color: colors.ink },
  hint: { fontFamily: fonts.medium, fontSize: 13, color: colors.soft },
  row: { flexDirection: 'row', gap: 8, marginTop: 4 },
  input: { flex: 1, minHeight: 48, borderRadius: 16, borderWidth: 1.5, borderColor: colors.line, paddingHorizontal: 14, fontFamily: fonts.medium, fontSize: 16, color: colors.ink },
  add: { minHeight: 48, borderRadius: 16, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink },
  addText: { fontFamily: fonts.bold, fontSize: 15, color: colors.paper },
  pressed: { transform: [{ scale: 0.95 }] },
  problem: { fontFamily: fonts.medium, fontSize: 14, color: colors.problem },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 },
  chipFan: { backgroundColor: colors.ink },
  chipRest: { backgroundColor: 'rgba(21,19,31,0.06)' },
  chipText: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink },
  chipTextFan: { color: colors.paper },
  subhead: { fontFamily: fonts.bold, fontSize: 13, color: colors.soft, marginTop: 10 },
  idea: { borderWidth: 1.5, borderColor: colors.line, borderStyle: 'dashed', gap: 2 },
  ideaText: { fontFamily: fonts.medium, fontSize: 15, color: colors.soft },
});
