import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';

import { VERDICTS } from '@/lib/tagging';
import { colors, type Palette } from '@/lib/theme';
import type { Answer, Verdict } from '@/lib/types';

const ICONS: Record<Verdict, keyof typeof Ionicons.glyphMap> = {
  like: 'thumbs-up',
  dislike: 'thumbs-down',
  forWhen: 'bookmark',
  notNow: 'play-skip-forward',
};

type Props = { verdict: Verdict; answer?: Answer; palette: Palette; onPress: () => void };

export function VerdictButton({ verdict, answer, palette, onPress }: Props) {
  const { label } = VERDICTS[verdict];
  const color = answer ? colors.paper : palette.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={answer?.word ? `${label}, ${answer.word}` : label}
      accessibilityState={{ selected: Boolean(answer) }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: answer ? palette.accent : colors.paper },
        pressed && styles.pressed,
      ]}
    >
      <Ionicons name={ICONS[verdict]} size={24} color={color} />
      <Text style={[styles.label, { color }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {answer?.word ?? label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 80, height: 80, borderRadius: 24, alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 6 },
  pressed: { transform: [{ scale: 0.92 }] },
  label: { fontSize: 13, fontWeight: '600' },
});
