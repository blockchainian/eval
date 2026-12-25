import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Action } from '@/components/ui/action';
import { fetchDiscover } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { BrowseCategoryTile, DiscoverPayload } from '@/types/music';

function openResults(query = '') {
  router.push({ pathname: '/search/results', params: { q: query } });
}

function CategoryCard({ tile, tall = false }: { tile: BrowseCategoryTile; tall?: boolean }) {
  return (
    <Action
      label={tile.title}
      onPress={() => openResults(tile.query)}
      style={[styles.category, tall && styles.tall, { backgroundColor: tile.backgroundColor }]}
    >
      {tall && (
        <LinearGradient colors={['transparent', '#00000070']} style={StyleSheet.absoluteFill} />
      )}
      <Image source={IMAGE_ASSETS[tile.imageKey]} style={[styles.cover, tall && styles.largeCover]} />
      <Text style={[styles.categoryTitle, tall && styles.largeTitle]}>{tile.title}</Text>
    </Action>
  );
}

function DiscoverHeader({ feed }: { feed: DiscoverPayload }) {
  const { viewer, searchPlaceholder } = feed;

  return (
    <>
      <View style={styles.topBar}>
        <View style={[styles.avatar, { backgroundColor: viewer.avatarBgColor }]}>
          <Text accessibilityLabel={viewer.displayName} style={styles.initial}>{viewer.initial}</Text>
        </View>
        <Text accessibilityRole="header" style={styles.title}>Search</Text>
        <Action
          label="Camera"
          style={styles.camera}
          onPress={() => Alert.alert('Camera', 'Scanning is unavailable in this preview.')}
        >
          <SymbolView name="camera" size={24} tintColor="white" />
        </Action>
      </View>

      <Action label={searchPlaceholder} style={styles.search} onPress={() => openResults()}>
        <SymbolView name="magnifyingglass" size={23} weight="semibold" tintColor="black" />
        <Text style={styles.placeholder}>{searchPlaceholder}</Text>
      </Action>

      <Text accessibilityRole="header" style={styles.heading}>Start browsing</Text>
      <View style={styles.quickGrid}>
        {feed.startBrowsing.map(tile => <CategoryCard key={tile.id} tile={tile} />)}
      </View>

      <Text accessibilityRole="header" style={styles.heading}>Discover something new</Text>
      <View style={styles.discoveryRow}>
        {feed.discoverSomethingNew.map(card => (
          <Action
            key={card.id}
            label={card.title}
            style={styles.discoveryCard}
            onPress={() => openResults(card.query)}
          >
            <Image source={IMAGE_ASSETS[card.imageKey]} style={StyleSheet.absoluteFill} />
            <LinearGradient
              colors={['transparent', '#000000cc']}
              start={{ x: 0.5, y: 0.55 }}
              style={StyleSheet.absoluteFill}
            />
            <Text style={styles.discoveryTitle}>{card.title}</Text>
          </Action>
        ))}
      </View>

      <Text accessibilityRole="header" style={styles.heading}>Browse all</Text>
    </>
  );
}

export default function SearchHome() {
  const { bottom } = useSafeAreaInsets();
  const { data: feed, isError, refetch } = useQuery({
    queryKey: ['discover'],
    queryFn: fetchDiscover,
  });

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {feed ? (
        <FlatList
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottom + 65 }}
          ListHeaderComponent={<DiscoverHeader feed={feed} />}
          data={feed.browseAll}
          numColumns={2}
          columnWrapperStyle={styles.browseRow}
          renderItem={({ item }) => <CategoryCard tile={item} tall />}
        />
      ) : isError ? (
        <Action label="Retry" onPress={() => refetch()} style={styles.retry}>
          <Text style={styles.categoryTitle}>Unable to load search. Tap to retry.</Text>
        </Action>
      ) : (
        <ActivityIndicator color={colors.accent} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, justifyContent: 'center' },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6, marginBottom: 12 },
  avatar: {
    width: 33, height: 33, borderRadius: 17, borderCurve: 'continuous',
    justifyContent: 'center', alignItems: 'center',
  },
  initial: { color: 'black', fontSize: 16, fontWeight: '700' },
  title: { flex: 1, color: 'white', fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  camera: { width: 44, height: 44, marginRight: -8, alignItems: 'center', justifyContent: 'center' },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 12,
    backgroundColor: '#FFFFFF', borderRadius: 6, borderCurve: 'continuous',
  },
  placeholder: { flex: 1, color: 'black', fontSize: 16, fontWeight: '600' },
  heading: {
    color: 'white', fontWeight: '800', fontSize: 20, letterSpacing: -0.4,
    marginTop: 23, marginBottom: 14,
  },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 15, rowGap: 14 },
  browseRow: { gap: 15, marginBottom: 15 },
  category: {
    flexBasis: '45%', flexGrow: 1, minHeight: 66, padding: 11, paddingRight: 54,
    borderRadius: 6, borderCurve: 'continuous', overflow: 'hidden',
  },
  tall: { minHeight: 107, paddingRight: 64 },
  cover: {
    position: 'absolute', width: 64, height: 64, bottom: -12, right: -15,
    borderRadius: 4, borderCurve: 'continuous', transform: [{ rotate: '25deg' }],
  },
  largeCover: { width: 80, height: 80, bottom: -16, right: -16 },
  categoryTitle: { color: 'white', fontWeight: '800', fontSize: 16, letterSpacing: -0.3 },
  largeTitle: { fontSize: 19 },
  discoveryRow: { flexDirection: 'row', gap: 16 },
  discoveryCard: {
    flex: 1, minHeight: 191, justifyContent: 'flex-end', overflow: 'hidden',
    borderRadius: 10, borderCurve: 'continuous', paddingHorizontal: 8, paddingVertical: 12,
  },
  discoveryTitle: { color: 'white', fontWeight: '700', fontSize: 14, letterSpacing: -0.3 },
  retry: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
