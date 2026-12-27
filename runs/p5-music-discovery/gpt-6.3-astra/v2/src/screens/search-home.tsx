import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MusicButton } from '@/components/ui/music-button';
import { fetchDiscover } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { BrowseCategoryTile, DiscoverPayload } from '@/types/music';

export default function SearchHomeScreen() {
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
          <MusicButton onPress={() => refetch()}>
            <Text style={styles.sectionTitle}>Couldn’t load Search. Try again</Text>
          </MusicButton>
        )}
      </View>
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <FlatList
        contentContainerStyle={styles.feed}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={<DiscoverHeader feed={feed} />}
        data={feed.browseAll}
        numColumns={2}
        columnWrapperStyle={styles.browseRow}
        keyExtractor={(tile) => tile.id}
        renderItem={({ item }) => <CategoryCard tile={item} size="large" />}
      />
    </SafeAreaView>
  );
}

function DiscoverHeader({ feed }: { feed: DiscoverPayload }) {
  const { viewer, searchPlaceholder, startBrowsing, discoverSomethingNew } = feed;

  return (
    <>
      <View style={styles.toolbar}>
        <View style={[styles.avatar, { backgroundColor: viewer.avatarBgColor }]}>
          <Text accessibilityLabel={viewer.displayName} maxFontSizeMultiplier={1.5} style={styles.initial}>
            {viewer.initial}
          </Text>
        </View>
        <Text accessibilityRole="header" style={styles.title}>Search</Text>
        <MusicButton
          accessibilityLabel="Camera"
          style={styles.camera}
          onPress={() => Alert.alert('Camera', 'Scan a code to find music.')}
        >
          <SymbolView name="camera" size={25} tintColor="white" />
        </MusicButton>
      </View>

      <MusicButton
        style={styles.searchBar}
        accessibilityLabel={searchPlaceholder}
        onPress={() => router.push('/search/results')}
      >
        <SymbolView name="magnifyingglass" size={23} tintColor="black" />
        <Text style={styles.placeholder}>{searchPlaceholder}</Text>
      </MusicButton>

      <Text accessibilityRole="header" style={styles.sectionTitle}>Start browsing</Text>
      <View style={styles.categories}>
        {startBrowsing.map((tile) => <CategoryCard key={tile.id} tile={tile} size="small" />)}
      </View>

      <Text accessibilityRole="header" style={styles.sectionTitle}>Discover something new</Text>
      <View style={styles.discoverCards}>
        {discoverSomethingNew.map((card) => (
          <MusicButton
            key={card.id}
            accessibilityLabel={card.title}
            onPress={() => openResults(card.query)}
            style={styles.discoverCard}
          >
            <Image source={IMAGE_ASSETS[card.imageKey]} style={StyleSheet.absoluteFill} />
            <Text maxFontSizeMultiplier={1.8} style={styles.discoverTitle}>{card.title}</Text>
          </MusicButton>
        ))}
      </View>

      <Text accessibilityRole="header" style={styles.sectionTitle}>Browse all</Text>
    </>
  );
}

function CategoryCard({ tile, size }: { tile: BrowseCategoryTile; size: 'small' | 'large' }) {
  const isLarge = size === 'large';

  return (
    <View style={styles.column}>
      <MusicButton
        accessibilityLabel={tile.title}
        onPress={() => openResults(tile.query)}
        style={[
          styles.categoryCard,
          { backgroundColor: tile.backgroundColor, minHeight: isLarge ? 106 : 64 },
        ]}
      >
        <Image
          source={IMAGE_ASSETS[tile.imageKey]}
          style={[styles.cover, isLarge ? styles.largeCover : styles.smallCover]}
        />
        <Text style={styles.categoryTitle}>{tile.title}</Text>
      </MusicButton>
    </View>
  );
}

function openResults(query: string) {
  router.push({ pathname: '/search/results', params: { q: query } });
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  status: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  feed: { paddingHorizontal: 8, paddingTop: 10, paddingBottom: 100 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 8, paddingRight: 6 },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontSize: 17, color: 'black' },
  title: {
    flex: 1,
    color: 'white',
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  camera: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    marginTop: 14,
    marginHorizontal: 8,
    paddingHorizontal: 16,
    gap: 9,
    backgroundColor: 'white',
    borderRadius: 6,
    borderCurve: 'continuous',
  },
  placeholder: { flex: 1, color: 'black', fontSize: 16 },
  sectionTitle: {
    marginHorizontal: 8,
    marginVertical: 16,
    color: 'white',
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  categories: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 },
  browseRow: { marginBottom: 16 },
  column: { width: '50%', paddingHorizontal: 8 },
  categoryCard: {
    flexGrow: 1,
    paddingLeft: 8,
    paddingRight: 55,
    paddingVertical: 8,
    borderRadius: 4,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  categoryTitle: { color: 'white', fontSize: 16, fontWeight: '700', lineHeight: 22 },
  cover: {
    position: 'absolute',
    transform: [{ rotate: '25deg' }],
    borderRadius: 3,
    borderCurve: 'continuous',
    boxShadow: '0 2px 8px rgba(0,0,0,0.28)',
  },
  smallCover: { width: 58, height: 58, right: -10, top: 9 },
  largeCover: { width: 76, height: 76, right: -27, top: 30 },
  discoverCards: { flexDirection: 'row', gap: 16, marginHorizontal: 8, marginTop: 4 },
  discoverCard: {
    flex: 1,
    aspectRatio: 330 / 574,
    justifyContent: 'flex-end',
    paddingHorizontal: 12,
    paddingBottom: 12,
    borderRadius: 9,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  discoverTitle: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: 'white' },
});
