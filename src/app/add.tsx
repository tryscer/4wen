import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { useLibrary } from '@/lib/LibraryProvider';
import { searchSongs } from '@/lib/musicbrainz';
import { addSong, hasSong } from '@/lib/tagging';
import { colors } from '@/lib/theme';
import type { Song } from '@/lib/types';

type Status = 'idle' | 'searching' | 'done' | 'failed';

export default function AddScreen() {
  const { state, update } = useLibrary();
  const [text, setText] = useState('');
  const [results, setResults] = useState<Song[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [problem, setProblem] = useState('');
  const running = useRef<AbortController | null>(null);

  useEffect(() => () => running.current?.abort(), []);

  const search = async () => {
    if (!text.trim()) return;
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setStatus('searching');
    setResults([]);
    try {
      const songs = await searchSongs(text, controller.signal);
      if (controller.signal.aborted) return;
      setResults(songs);
      setStatus('done');
    } catch {
      if (!controller.signal.aborted) setStatus('failed');
    }
  };

  const addByHand = () => {
    if (!title.trim() || !artist.trim()) {
      setProblem('Enter both a title and an artist');
      return;
    }
    const song = { id: `own-${Date.now()}`, title: title.trim(), artist: artist.trim() };
    if (hasSong(state, song)) {
      setProblem('That song is already in your list');
      return;
    }
    update((s) => addSong(s, song));
    setTitle('');
    setArtist('');
    setProblem('');
  };

  return (
    <FlatList
      data={results}
      keyExtractor={(song) => song.id}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <View>
          <Text style={styles.count}>
            {state.songs.length === 1 ? '1 song in your list' : `${state.songs.length} songs in your list`}
          </Text>
          <TextInput
            accessibilityLabel="Song or artist"
            placeholder="Song or artist"
            placeholderTextColor={colors.soft}
            value={text}
            onChangeText={setText}
            onSubmitEditing={search}
            returnKeyType="search"
            autoCorrect={false}
            style={styles.input}
          />
          <Pressable accessibilityRole="button" onPress={search} style={styles.button}>
            <Text style={styles.buttonText}>Search</Text>
          </Pressable>
          {status === 'searching' && <ActivityIndicator style={styles.message} color={colors.ink} />}
          {status === 'failed' && <Text style={styles.message}>Search isn’t answering right now. Try again, or add the song yourself below.</Text>}
          {status === 'done' && results.length === 0 && <Text style={styles.message}>No matches. Try fewer words, or add the song yourself below.</Text>}
        </View>
      }
      renderItem={({ item }) => {
        const added = hasSong(state, item);
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.title}, ${item.artist}, ${added ? 'added' : 'add'}`}
            onPress={() => update((s) => addSong(s, item))}
            style={styles.row}
          >
            <Cover songId={item.id} size={44} />
            <View style={styles.rowText}>
              <Text style={styles.rowTitle} numberOfLines={1}>{item.title}</Text>
              <Text style={styles.rowArtist} numberOfLines={1}>{item.artist}</Text>
            </View>
            <Text style={[styles.add, added && styles.added]}>{added ? 'Added' : 'Add'}</Text>
          </Pressable>
        );
      }}
      ListFooterComponent={
        <View style={styles.byHand}>
          <Text style={styles.heading}>Can’t find it?</Text>
          <TextInput accessibilityLabel="Title" placeholder="Title" placeholderTextColor={colors.soft} value={title} onChangeText={(v) => { setTitle(v); setProblem(''); }} style={styles.input} />
          <TextInput accessibilityLabel="Artist" placeholder="Artist" placeholderTextColor={colors.soft} value={artist} onChangeText={(v) => { setArtist(v); setProblem(''); }} onSubmitEditing={addByHand} style={[styles.input, styles.second]} />
          {problem !== '' && <Text style={styles.problem} accessibilityRole="alert">{problem}</Text>}
          <Pressable accessibilityRole="button" onPress={addByHand} style={[styles.button, styles.quiet]}>
            <Text style={[styles.buttonText, styles.quietText]}>Add it yourself</Text>
          </Pressable>
          <Text style={styles.credit}>Song search by MusicBrainz</Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 48, width: '100%', maxWidth: 560, alignSelf: 'center' },
  count: { fontSize: 15, color: colors.soft, marginBottom: 12 },
  input: { minHeight: 52, borderRadius: 16, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16, fontSize: 16, color: colors.ink },
  second: { marginTop: 8 },
  button: { minHeight: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink, marginTop: 8, marginBottom: 12 },
  buttonText: { color: colors.paper, fontSize: 16, fontWeight: '700' },
  quiet: { backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.ink },
  quietText: { color: colors.ink },
  message: { fontSize: 16, lineHeight: 23, color: colors.soft, marginVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, borderBottomWidth: 1, borderBottomColor: colors.line },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 16, fontWeight: '600', color: colors.ink },
  rowArtist: { fontSize: 14, color: colors.soft },
  add: { fontSize: 15, fontWeight: '700', color: colors.ink },
  added: { color: colors.soft, fontWeight: '400' },
  byHand: { marginTop: 32 },
  heading: { fontSize: 18, fontWeight: '700', color: colors.ink, marginBottom: 12 },
  problem: { color: colors.problem, fontSize: 14, marginTop: 6 },
  credit: { fontSize: 13, color: colors.soft, marginTop: 12 },
});
