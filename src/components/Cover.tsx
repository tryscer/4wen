import { StyleSheet, View } from 'react-native';

import { hash, paletteFor } from '@/lib/theme';

/** A cover drawn from the song's id, since we have no rights to show the real one. */
export function Cover({ songId, size }: { songId: string; size: number }) {
  const { base, shape, accent } = paletteFor(songId);
  const seed = hash(songId + 'cover');
  const kind = seed % 3;
  const turn = `${(seed % 7) * 15 - 45}deg`;
  const bars = [0.35, 0.7, 0.5, 0.9, 0.6].map((h, i) => Math.min(1, h + (((seed >>> (i * 3)) % 5) - 2) * 0.08));

  return (
    <View
      accessible={false}
      style={[styles.cover, { width: size, height: size, borderRadius: size * 0.1, backgroundColor: base }]}
    >
      {kind === 0 && (
        <>
          <View style={[styles.circle, { width: size * 0.8, height: size * 0.8, borderRadius: size, backgroundColor: shape, left: size * 0.32, top: size * 0.28 }]} />
          <View style={[styles.circle, { width: size * 0.36, height: size * 0.36, borderRadius: size, backgroundColor: accent, left: size * 0.14, top: size * 0.14 }]} />
        </>
      )}
      {kind === 1 && (
        <View style={[styles.bars, { padding: size * 0.14, gap: size * 0.05 }]}>
          {bars.map((height, i) => (
            <View key={i} style={{ flex: 1, height: `${height * 100}%`, backgroundColor: i % 2 ? accent : shape, borderRadius: size * 0.03 }} />
          ))}
        </View>
      )}
      {kind === 2 && (
        <View style={{ transform: [{ rotate: turn }], position: 'absolute', left: -size * 0.3, right: -size * 0.3, top: size * 0.3 }}>
          <View style={{ height: size * 0.2, backgroundColor: shape }} />
          <View style={{ height: size * 0.2, backgroundColor: accent }} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { overflow: 'hidden' },
  circle: { position: 'absolute' },
  bars: { flex: 1, flexDirection: 'row', alignItems: 'flex-end' },
});
