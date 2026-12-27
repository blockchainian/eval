import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MusicButton } from '@/components/music-controls';
import { fetchDiscover } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { BrowseCategoryTile, DiscoverPayload } from '@/types/music';

export default function SearchHomeScreen() {
  const insets = useSafeAreaInsets();
  const { data: feed, isPending, refetch } = useQuery({
    queryKey: ['discover'],
    queryFn: fetchDiscover,
  });

  if (!feed) {
    return (
      <View style={styles.status}>
        {isPending ? (
          <ActivityIndicator color={colors.accent} />
        ) : (
          <MusicButton onPress={() => refetch()} accessibilityLabel="Retry">
            <Text style={styles.heading}>Unable to load Search. Try again</Text>
          </MusicButton>
        )}
      </View>
    );
  }

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 64 }]}
      contentInsetAdjustmentBehavior="automatic"
      data={feed.browseAll}
      numColumns={2}
      keyExtractor={(tile) => tile.id}
      columnWrapperStyle={styles.row}
      ListHeaderComponent={<DiscoveryHeader feed={feed} />}
      renderItem={({ item: tile }) => <BrowseTile tile={tile} size="large" />}
    />
  );
}

function DiscoveryHeader({ feed }: { feed: DiscoverPayload }) {
  const { viewer, searchPlaceholder, startBrowsing, discoverSomethingNew } = feed;

  return (
    <>
      <View style={styles.header}>
        <View
          accessible
          accessibilityLabel={viewer.displayName}
          style={[styles.avatar, { backgroundColor: viewer.avatarBgColor }]}
        >
          <Text maxFontSizeMultiplier={1.4} style={styles.initial}>{viewer.initial}</Text>
        </View>
        <Text accessibilityRole="header" style={styles.title}>Search</Text>
        <MusicButton
          accessibilityLabel="Camera"
          style={styles.camera}
          onPress={() => Alert.alert('Camera', 'Scan a code to find music.')}
        >
          <SymbolView name="camera" tintColor={colors.textPrimary} size={28} />
        </MusicButton>
      </View>

      <MusicButton
        accessibilityLabel={searchPlaceholder}
        onPress={() => router.push('/search/results')}
        style={styles.searchBar}
      >
        <SymbolView name="magnifyingglass" tintColor="#000" size={26} />
        <Text style={styles.placeholder}>{searchPlaceholder}</Text>
      </MusicButton>

      <Text accessibilityRole="header" style={styles.heading}>Start browsing</Text>
      <View style={[styles.row, styles.categories]}>
        {startBrowsing.map((tile) => (
          <BrowseTile key={tile.id} tile={tile} size="small" />
        ))}
      </View>

      <Text accessibilityRole="header" style={styles.heading}>Discover something new</Text>
      <View style={styles.recommendations}>
        {discoverSomethingNew.map((card) => (
          <MusicButton
            key={card.id}
            style={styles.recommendation}
            accessibilityLabel={card.title}
            onPress={() => openResults(card.query)}
          >
            <Image source={IMAGE_ASSETS[card.imageKey]} style={StyleSheet.absoluteFill} />
            <Text style={styles.recommendationTitle}>{card.title}</Text>
          </MusicButton>
        ))}
      </View>

      <Text accessibilityRole="header" style={styles.heading}>Browse all</Text>
    </>
  );
}

function BrowseTile({ tile, size }: { tile: BrowseCategoryTile; size: 'small' | 'large' }) {
  return (
    <MusicButton
      accessibilityLabel={tile.title}
      style={[styles.tile, styles[size], { backgroundColor: tile.backgroundColor }]}
      onPress={() => openResults(tile.query)}
    >
      <Image
        source={IMAGE_ASSETS[tile.imageKey]}
        style={[styles.cover, size === 'large' && styles.collectionCover]}
      />
      <Text style={styles.tileTitle}>{tile.title}</Text>
    </MusicButton>
  );
}

function openResults(query: string) {
  router.push({ pathname: '/search/results', params: { q: query } });
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  status: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 16 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    gap: 8,
    marginBottom: 4,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontSize: 17, color: '#000' },
  title: { flex: 1, color: colors.textPrimary, fontSize: 24, letterSpacing: -0.85, fontWeight: '700' },
  camera: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  searchBar: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    borderCurve: 'continuous',
    borderRadius: 7,
    backgroundColor: '#FEFEFE',
  },
  placeholder: { flex: 1, fontSize: 16, color: '#000' },
  heading: {
    marginTop: 16,
    color: colors.textPrimary,
    fontSize: 20, letterSpacing: -0.5,
    fontWeight: '700',
    lineHeight: 24,
  },
  row: { flexDirection: 'row', gap: 16, marginTop: 16 },
  categories: { flexWrap: 'wrap' },
  tile: {
    flexGrow: 1,
    padding: 8,
    borderRadius: 5,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  small: { flexBasis: '45%', minHeight: 64.33 },
  large: { flexBasis: 0, minHeight: 106 },
  cover: {
    position: 'absolute',
    top: 8,
    right: -8,
    width: 57,
    height: 57,
    borderRadius: 3,
    transform: [{ rotate: '25deg' }],
  },
  collectionCover: { top: 31, right: -28, width: 76, height: 76 },
  tileTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
    letterSpacing: -0.25, marginRight: 43,
  },
  recommendations: { marginTop: 19, flexDirection: 'row', gap: 16 },
  recommendation: {
    flex: 1,
    aspectRatio: 330 / 574,
    justifyContent: 'flex-end',
    borderCurve: 'continuous',
    borderRadius: 10,
    overflow: 'hidden',
    padding: 12, paddingRight: 6,
  },
  recommendationTitle: { color: colors.textPrimary, fontSize: 13, letterSpacing: -0.32, fontWeight: '700' },
});
