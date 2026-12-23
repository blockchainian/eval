import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconButton, MusicButton, MusicIcon, RequestError } from '@/components/ui/music-controls';
import { fetchDiscover } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

function CategoryGrid({ tiles, tall, openSearch }: {
  tiles: BrowseCategoryTile[];
  tall?: boolean;
  openSearch: (query: string) => void;
}) {
  const rows = [];
  for (let index = 0; index < tiles.length; index += 2) {
    rows.push(tiles.slice(index, index + 2));
  }

  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View key={row[0].id} style={styles.gridRow}>
          {row.map((tile) => (
            <MusicButton
              key={tile.id}
              style={[styles.tile, tall && styles.tallTile, { backgroundColor: tile.backgroundColor }]}
              onPress={() => openSearch(tile.query)}
            >
              <Image source={IMAGE_ASSETS[tile.imageKey]} style={[styles.tileCover, tall && styles.tallTileCover]} />
              <Text style={styles.tileLabel}>{tile.title}</Text>
            </MusicButton>
          ))}
          {row.length === 1 && <View style={styles.tileSpacer} />}
        </View>
      ))}
    </View>
  );
}

export default function SearchHome({ openSearch }: { openSearch: (query?: string) => void }) {
  const discover = useQuery({ queryKey: ['discover'], queryFn: fetchDiscover });
  const feed = discover.data;
  const sections = feed ? [
    { title: 'Start browsing', content: <CategoryGrid tiles={feed.startBrowsing} openSearch={openSearch} /> },
    {
      title: 'Discover something new',
      content: (
        <View style={styles.gridRow}>
          {feed.discoverSomethingNew.map((card) => (
            <MusicButton key={card.id} style={styles.discoverCard} onPress={() => openSearch(card.query)}>
              <Image source={IMAGE_ASSETS[card.imageKey]} style={StyleSheet.absoluteFill} />
              <LinearGradient colors={['transparent', '#0009']} style={styles.discoverShade} />
              <Text style={styles.discoverLabel}>{card.title}</Text>
            </MusicButton>
          ))}
        </View>
      ),
    },
    { title: 'Browse all', content: <CategoryGrid tiles={feed.browseAll} tall openSearch={openSearch} /> },
  ] : [];

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <FlatList
        data={sections}
        keyExtractor={(section) => section.title}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.headingRow}>
              {feed && (
                <View accessible accessibilityLabel={feed.viewer.displayName} style={[styles.avatar, { backgroundColor: feed.viewer.avatarBgColor }]}>
                  <Text style={styles.initial}>{feed.viewer.initial}</Text>
                </View>
              )}
              <Text accessibilityRole="header" style={styles.title}>Search</Text>
              <IconButton icon="camera" label="Camera" size={26} onPress={() => Alert.alert('Camera', 'Camera search is unavailable.')} />
            </View>
            {feed && (
              <MusicButton style={styles.searchBar} onPress={() => openSearch()}>
                <MusicIcon name="magnifyingglass" color="#141115" />
                <Text style={styles.placeholder}>{feed.searchPlaceholder}</Text>
              </MusicButton>
            )}
          </View>
        }
        ListEmptyComponent={discover.isPending
          ? <ActivityIndicator color={colors.accent} />
          : <RequestError message="Unable to load discovery." retry={() => void discover.refetch()} />}
        renderItem={({ item }) => (
          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>{item.title}</Text>
            {item.content}
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 104 },
  header: { gap: 14, marginBottom: 16 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  avatar: { width: 34, minHeight: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  initial: { color: '#111', fontSize: 18, fontWeight: '600' },
  title: { flex: 1, color: '#fff', fontSize: 25, fontWeight: '800', letterSpacing: -0.45 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff',
    borderRadius: 10, borderCurve: 'continuous', minHeight: 48, paddingHorizontal: 15, paddingVertical: 8,
  },
  placeholder: { flex: 1, color: '#151215', fontSize: 16 },
  section: { gap: 16, marginBottom: 16 },
  sectionTitle: { color: '#fff', fontSize: 20, fontWeight: '800', letterSpacing: -0.35 },
  grid: { gap: 16 },
  gridRow: { flexDirection: 'row', gap: 16 },
  tile: { flex: 1, minHeight: 65, borderRadius: 7, borderCurve: 'continuous', overflow: 'hidden', padding: 9 },
  tileSpacer: { flex: 1 },
  tallTile: { minHeight: 106 },
  tileCover: {
    position: 'absolute', right: -11, bottom: -1, width: 61, height: 61, borderRadius: 4,
    transform: [{ rotate: '24deg' }],
  },
  tallTileCover: { width: 72, height: 72, bottom: 8 },
  tileLabel: { color: '#fff', fontSize: 16, fontWeight: '800', maxWidth: '72%' },
  discoverCard: {
    flex: 1, minHeight: 44, aspectRatio: 0.575, justifyContent: 'flex-end',
    padding: 10, overflow: 'hidden', borderRadius: 10, borderCurve: 'continuous',
  },
  discoverShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '42%' },
  discoverLabel: { color: '#fff', fontSize: 13, fontWeight: '800' },
});
