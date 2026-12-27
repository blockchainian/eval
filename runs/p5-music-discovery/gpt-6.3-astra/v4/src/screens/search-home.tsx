import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActionButton } from '@/components/ui/action-button';
import { fetchDiscover } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { BrowseCategoryTile, DiscoverPayload } from '@/types/music';

export default function SearchHome() {
  const { data: feed, isError, refetch } = useQuery({
    queryKey: ['discover'],
    queryFn: fetchDiscover,
  });

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      {feed ? (
        <FlatList
          data={feed.browseAll}
          numColumns={2}
          contentContainerStyle={styles.feed}
          columnWrapperStyle={styles.row}
          ListHeaderComponent={<DiscoverHeader feed={feed} />}
          renderItem={({ item }) => <CategoryCard tile={item} size={106} />}
        />
      ) : isError ? (
        <ActionButton onPress={() => refetch()}>
          <Text style={styles.heading}>Unable to load search. Retry</Text>
        </ActionButton>
      ) : (
        <ActivityIndicator color={colors.accent} />
      )}
    </SafeAreaView>
  );
}

function DiscoverHeader({ feed }: { feed: DiscoverPayload }) {
  const { viewer } = feed;

  return (
    <>
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: viewer.avatarBgColor }]}>
          <Text accessibilityLabel={viewer.displayName} style={styles.initial}>{viewer.initial}</Text>
        </View>
        <Text accessibilityRole="header" style={styles.title}>Search</Text>
        <ActionButton
          accessibilityLabel="Camera"
          style={styles.camera}
          onPress={() => Alert.alert('Camera', 'Scan a code to discover music.')}
        >
          <SymbolView name="camera" size={28} tintColor="white" />
        </ActionButton>
      </View>

      <ActionButton
        style={styles.search}
        hitSlop={0}
        accessibilityLabel={feed.searchPlaceholder}
        onPress={() => router.push('/search/results')}
      >
        <SymbolView name="magnifyingglass" size={24} weight="medium" tintColor="black" />
        <Text style={styles.placeholder}>{feed.searchPlaceholder}</Text>
      </ActionButton>

      <Text accessibilityRole="header" style={styles.heading}>Start browsing</Text>
      <View style={styles.categories}>
        {feed.startBrowsing.map(tile => <CategoryCard key={tile.id} tile={tile} size={64} />)}
      </View>

      <Text accessibilityRole="header" style={styles.heading}>Discover something new</Text>
      <View style={styles.discover}>
        {feed.discoverSomethingNew.map(card => (
          <ActionButton
            key={card.id}
            accessibilityLabel={card.title}
            style={styles.discoveryCard}
            hitSlop={0}
            onPress={() => openResults(card.query)}
          >
            <Image source={IMAGE_ASSETS[card.imageKey]} style={StyleSheet.absoluteFill} />
            <LinearGradient
              colors={['transparent', 'rgba(0,0,0,0.55)']}
              style={styles.shade}
            />
            <Text style={styles.caption}>{card.title}</Text>
          </ActionButton>
        ))}
      </View>

      <Text accessibilityRole="header" style={styles.heading}>Browse all</Text>
    </>
  );
}

function CategoryCard({ tile, size }: { tile: BrowseCategoryTile; size: number }) {
  return (
    <ActionButton
      accessibilityLabel={tile.title}
      hitSlop={0}
      style={[styles.category, { minHeight: size, backgroundColor: tile.backgroundColor }]}
      onPress={() => openResults(tile.query)}
    >
      <Image
        source={IMAGE_ASSETS[tile.imageKey]}
        style={[styles.art, { top: size === 64 ? 10 : 29 }]}
      />
      <Text style={styles.categoryTitle}>{tile.title}</Text>
    </ActionButton>
  );
}

function openResults(query: string) {
  router.push({ pathname: '/search/results', params: { q: query } });
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  feed: { paddingHorizontal: 16, paddingBottom: 102 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 64 },
  avatar: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 17 },
  title: { flex: 1, color: 'white', fontSize: 24, fontWeight: '700', letterSpacing: -0.8 },
  camera: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  search: {
    marginTop: 4, minHeight: 48, paddingHorizontal: 16, gap: 8,
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FEFEFE',
    borderRadius: 6, borderCurve: 'continuous',
  },
  placeholder: { flex: 1, fontSize: 16, color: 'black' },
  heading: {
    fontSize: 20, lineHeight: 24, fontWeight: '700', letterSpacing: -0.5,
    color: 'white', marginVertical: 16,
  },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  row: { gap: 16, marginBottom: 16 },
  category: {
    width: '46%', flexGrow: 1, overflow: 'hidden', padding: 8,
    borderRadius: 4, borderCurve: 'continuous',
  },
  categoryTitle: { color: 'white', fontSize: 16, fontWeight: '700', lineHeight: 22, width: '70%' },
  art: {
    width: 52, height: 52, position: 'absolute', right: -4,
    transform: [{ rotate: '24deg' }], borderRadius: 3, borderCurve: 'continuous',
  },
  discover: { flexDirection: 'row', gap: 16, marginTop: 4 },
  discoveryCard: {
    flex: 1, aspectRatio: 330 / 574, borderRadius: 10, borderCurve: 'continuous',
    overflow: 'hidden', justifyContent: 'flex-end', paddingLeft: 12, paddingRight: 6, paddingBottom: 12,
  },
  shade: { ...StyleSheet.absoluteFill, top: '60%' },
  caption: { color: 'white', fontSize: 13, letterSpacing: -0.35, lineHeight: 18, fontWeight: '700' },
});
