import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { isDemoSong } from '@/lib/demoSongs';
import { exportLibrary } from '@/lib/exportLibrary';
import { useLibrary } from '@/lib/LibraryProvider';
import { openInAppleMusic } from '@/lib/openInAppleMusic';
import { describe, removeSong } from '@/lib/tagging';
import { colors } from '@/lib/theme';
import type { LibraryState, Song, Verdict } from '@/lib/types';

export default function TagsScreen() {
  const { state, update } = useLibrary();
  const [removed, setRemoved] = useState<{ title: string; before: LibraryState } | null>(null);
  const [exportFailed, setExportFailed] = useState(false);
  const [openFailed, setOpenFailed] = useState(false);

  const remove = (song: Song) => {
    setRemoved({ title: song.title, before: state });
    update((s) => removeSong(s, song.id));
  };

  const runExport = () => {
    setExportFailed(false);
    exportLibrary(state).catch(() => setExportFailed(true));
  };

  return (
    <FlatList
      data={state.songs}
      keyExtractor={(song) => song.id}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <View style={styles.top}>
          {removed && (
            <View style={styles.removed}>
              <Text style={styles.removedText} numberOfLines={1}>Removed {removed.title}</Text>
              <Pressable accessibilityRole="button" hitSlop={12} onPress={() => { update(() => removed.before); setRemoved(null); }}>
                <Text style={styles.action}>Undo</Text>
              </Pressable>
            </View>
          )}
          {openFailed && <Text style={styles.problem}>Apple Music didn’t open. Try again.</Text>}
          {exportFailed && <Text style={styles.problem}>The export didn’t work. Try again.</Text>}
        </View>
      }
      ListEmptyComponent={<Text style={styles.empty}>Songs you add will show up here with your tags.</Text>}
      renderItem={({ item }) => {
        const answers = Object.entries(state.answers[item.id] ?? {}) as [Verdict, { word?: string }][];
        return (
          <View style={styles.row}>
            <Cover songId={item.id} size={52} />
            <View style={styles.text}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.artist}>{item.artist}</Text>
              {answers.length === 0 ? (
                <Text style={styles.none}>No tags yet</Text>
              ) : (
                answers.map(([verdict, answer]) => (
                  <Text key={verdict} style={styles.answer}>{describe(verdict, answer.word)}</Text>
                ))
              )}
              <View style={styles.actions}>
                {!isDemoSong(item) && (
                  <Pressable accessibilityRole="link" accessibilityLabel={`Open ${item.title} in Apple Music`} hitSlop={8} onPress={() => openInAppleMusic(item).catch(() => setOpenFailed(true))}>
                    <Text style={styles.action}>Open in Apple Music</Text>
                  </Pressable>
                )}
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${item.title}`} hitSlop={8} onPress={() => remove(item)}>
                  <Text style={styles.quiet}>Remove</Text>
                </Pressable>
              </View>
            </View>
          </View>
        );
      }}
      ListFooterComponent={
        state.songs.length > 0 ? (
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
  top: { gap: 8 },
  removed: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 12 },
  removedText: { flex: 1, fontSize: 15, color: colors.ink },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  text: { flex: 1 },
  title: { fontSize: 17, fontWeight: '700', color: colors.ink, textAlign: 'left' },
  artist: { fontSize: 14, color: colors.soft, textAlign: 'left' },
  answer: { fontSize: 16, lineHeight: 23, color: colors.ink, marginTop: 4 },
  none: { fontSize: 15, color: colors.soft, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 24, marginTop: 10 },
  action: { fontSize: 14, fontWeight: '700', color: colors.ink },
  quiet: { fontSize: 14, color: colors.soft },
  empty: { fontSize: 17, lineHeight: 25, color: colors.soft, paddingVertical: 24 },
  problem: { color: colors.problem, fontSize: 15 },
  export: { minHeight: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink, marginTop: 24 },
  exportText: { color: colors.paper, fontSize: 16, fontWeight: '700' },
});
