import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { exportLibrary } from '@/lib/exportLibrary';
import { useLibrary } from '@/lib/LibraryProvider';
import { describe } from '@/lib/tagging';
import { colors, fonts } from '@/lib/theme';
import type { Answer, Verdict } from '@/lib/types';

export default function TagsScreen() {
  const { state } = useLibrary();
  const [exportFailed, setExportFailed] = useState(false);

  const latest = (id: string) =>
    Object.values(state.answers[id] ?? {}).reduce((max, a) => (a && a.at > max ? a.at : max), '');
  const tagged = state.songs.filter((song) => latest(song.id)).sort((a, b) => latest(b.id).localeCompare(latest(a.id)));

  const runExport = () => {
    setExportFailed(false);
    exportLibrary(state).catch(() => setExportFailed(true));
  };

  return (
    <FlatList
      data={tagged}
      keyExtractor={(song) => song.id}
      contentContainerStyle={styles.content}
      ListHeaderComponent={exportFailed ? <Text style={styles.problem}>The export didn’t work. Try again.</Text> : undefined}
      ListEmptyComponent={<Text style={styles.empty}>Swipe a song and it shows up here with your tags.</Text>}
      renderItem={({ item }) => {
        const answers = Object.entries(state.answers[item.id] ?? {}) as [Verdict, Answer][];
        return (
          <View style={styles.row}>
            <Cover songId={item.id} size={60} />
            <View style={styles.text}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.artist}>{item.artist}</Text>
              {answers.map(([verdict, answer]) => (
                <Text key={verdict} style={styles.answer}>{describe(verdict, answer.word)}</Text>
              ))}
            </View>
          </View>
        );
      }}
      ListFooterComponent={
        tagged.length > 0 ? (
          <Pressable accessibilityRole="button" onPress={runExport} style={styles.export}>
            <Text style={styles.exportText}>Export your tags</Text>
          </Pressable>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 48, width: '100%', maxWidth: 560, alignSelf: 'center' },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  text: { flex: 1 },
  title: { fontFamily: fonts.bold, fontSize: 17, color: colors.ink, textAlign: 'left' },
  artist: { fontFamily: fonts.regular, fontSize: 14, color: colors.soft, textAlign: 'left' },
  answer: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 23, color: colors.ink, marginTop: 4 },
  empty: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 25, color: colors.soft, paddingVertical: 24 },
  problem: { fontFamily: fonts.medium, color: colors.problem, fontSize: 15, paddingVertical: 8 },
  export: { minHeight: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink, marginTop: 24 },
  exportText: { color: colors.paper, fontFamily: fonts.bold, fontSize: 16 },
});
