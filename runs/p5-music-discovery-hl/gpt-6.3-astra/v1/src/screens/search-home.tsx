import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/button';
import { fetchDiscover } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { BrowseCategoryTile, DiscoverPayload } from '@/types/music';

function openSearch(query: string) {
  router.push({ pathname: '/search/results', params: { q: query } });
}

const compactTile = { minHeight: 64, art: { width: 56, height: 56, right: -8, bottom: -1 } };
const largeTile = { minHeight: 106, art: { width: 64, height: 64, right: -19, bottom: 14 } };

function BrowseTile({ tile, layout }: { tile: BrowseCategoryTile; layout: typeof compactTile }) {
  return (
    <Button
      accessibilityLabel={tile.title}
      onPress={() => openSearch(tile.query)}
      style={[styles.tile, { minHeight: layout.minHeight, backgroundColor: tile.backgroundColor }]}
    >
      <Image source={IMAGE_ASSETS[tile.imageKey]} style={[styles.tileArt, layout.art]} />
      <Text style={styles.tileTitle}>{tile.title}</Text>
    </Button>
  );
}

function DiscoverHeader({ feed }: { feed: DiscoverPayload }) {
  return (
    <View style={styles.feed}>
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: feed.viewer.avatarBgColor }]}>
          <Text accessibilityLabel={feed.viewer.displayName} style={styles.initial}>
            {feed.viewer.initial}
          </Text>
        </View>
        <Text accessibilityRole="header" style={styles.title}>Search</Text>
        <Button
          accessibilityLabel="Camera"
          style={styles.camera}
          onPress={() => Alert.alert('Camera', 'Scan a code to find music.')}
        >
          <SymbolView name="camera" size={28} weight="medium" tintColor={colors.textPrimary} />
        </Button>
      </View>

      <Button
        accessibilityLabel={feed.searchPlaceholder}
        onPress={() => router.push('/search/results')}
        style={styles.search}
      >
        <SymbolView name="magnifyingglass" size={26} tintColor="black" />
        <Text style={styles.placeholder}>{feed.searchPlaceholder}</Text>
      </Button>

      <Text accessibilityRole="header" style={styles.heading}>Start browsing</Text>
      <View style={styles.grid}>
        {feed.startBrowsing.map(tile => (
          <BrowseTile key={tile.id} tile={tile} layout={compactTile} />
        ))}
      </View>

      <Text accessibilityRole="header" style={styles.heading}>Discover something new</Text>
      <View style={styles.discoverRow}>
        {feed.discoverSomethingNew.map(card => (
          <Button
            key={card.id}
            accessibilityLabel={card.title}
            onPress={() => openSearch(card.query)}
            style={styles.card}
          >
            <Image source={IMAGE_ASSETS[card.imageKey]} style={StyleSheet.absoluteFill} />
            <Text style={styles.caption}>{card.title}</Text>
          </Button>
        ))}
      </View>

      <Text accessibilityRole="header" style={styles.heading}>Browse all</Text>
    </View>
  );
}

export default function SearchHome() {
  const discover = useQuery({ queryKey: ['discover'], queryFn: fetchDiscover });

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      {discover.data ? (
        <FlatList
          contentContainerStyle={styles.content}
          columnWrapperStyle={styles.grid}
          ListHeaderComponent={<DiscoverHeader feed={discover.data} />}
          data={discover.data.browseAll}
          numColumns={2}
          renderItem={({ item }) => <BrowseTile tile={item} layout={largeTile} />}
        />
      ) : discover.isError ? (
        <Button onPress={() => discover.refetch()} style={styles.retry}>
          <Text style={styles.caption}>Unable to load categories. Tap to retry.</Text>
        </Button>
      ) : (
        <ActivityIndicator color={colors.accent} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingBottom: 120, gap: 16 },
  feed: { gap: 16, paddingTop: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: {
    minWidth: 32,
    minHeight: 32,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontSize: 17, color: 'black' },
  title: { flex: 1, fontSize: 24, letterSpacing: -0.9, fontWeight: '700', color: colors.textPrimary },
  camera: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 48,
    paddingHorizontal: 15,
    backgroundColor: '#FEFEFE',
    borderRadius: 6,
    borderCurve: 'continuous',
  },
  placeholder: { flex: 1, color: 'black', fontSize: 16 },
  heading: { color: colors.textPrimary, fontSize: 20, lineHeight: 24, fontWeight: '700', letterSpacing: -0.7 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  tile: {
    flexBasis: '45%',
    flexGrow: 1,
    overflow: 'hidden',
    padding: 8,
    paddingRight: 44,
    borderRadius: 4,
    borderCurve: 'continuous',
  },
  tileArt: {
    position: 'absolute',
    borderRadius: 3,
    transform: [{ rotate: '25deg' }],
  },
  tileTitle: { color: colors.textPrimary, fontSize: 16, lineHeight: 22, fontWeight: '700', letterSpacing: -0.3 },
  discoverRow: { flexDirection: 'row', gap: 16, marginTop: 4 },
  card: {
    flex: 1,
    aspectRatio: 330 / 574,
    justifyContent: 'flex-end',
    padding: 12,
    paddingRight: 6,
    overflow: 'hidden',
    borderRadius: 9,
    borderCurve: 'continuous',
  },
  caption: { color: colors.textPrimary, fontSize: 13, lineHeight: 18, fontWeight: '700', letterSpacing: -0.3 },
  retry: { alignSelf: 'center', padding: 16 },
});
