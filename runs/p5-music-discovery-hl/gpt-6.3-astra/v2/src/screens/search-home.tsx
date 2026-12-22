import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import {
  Alert,
  FlatList,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, LoadState } from '@/components/controls';
import { fetchDiscover } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { BrowseCategoryTile, DiscoverPayload } from '@/types/music';

function openResults(query: string) {
  router.push({ pathname: '/search/results', params: { q: query } });
}

function CategoryTile({
  category,
  width,
  style,
}: {
  category: BrowseCategoryTile;
  width: number;
  style?: ViewStyle;
}) {
  return (
    <Button
      accessibilityLabel={category.title}
      onPress={() => openResults(category.query)}
      style={[styles.category, style, { width, backgroundColor: category.backgroundColor }]}
    >
      <Image
        source={IMAGE_ASSETS[category.imageKey]}
        style={[styles.categoryArtwork, style && styles.largeArtwork]}
      />
      <Text style={styles.categoryTitle}>{category.title}</Text>
    </Button>
  );
}

function DiscoverHeader({ feed, categoryWidth }: { feed: DiscoverPayload; categoryWidth: number }) {
  return (
    <>
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: feed.viewer.avatarBgColor }]}>
          <Text accessibilityLabel={feed.viewer.displayName} style={styles.initial}>
            {feed.viewer.initial}
          </Text>
        </View>
        <Text accessibilityRole="header" style={styles.title}>
          Search
        </Text>
        <Button
          accessibilityLabel="Camera"
          style={styles.camera}
          onPress={() => Alert.alert('Camera', 'Scan a code to find music.')}
        >
          <SymbolView name="camera" size={24} tintColor="white" />
        </Button>
      </View>

      <Button
        accessibilityLabel={feed.searchPlaceholder}
        style={styles.search}
        onPress={() => router.push('/search/results')}
      >
        <SymbolView name="magnifyingglass" size={24} tintColor="black" />
        <Text style={styles.placeholder}>{feed.searchPlaceholder}</Text>
      </Button>

      <Text accessibilityRole="header" style={styles.heading}>
        Start browsing
      </Text>
      <View style={styles.grid}>
        {feed.startBrowsing.map((category) => (
          <CategoryTile key={category.id} category={category} width={categoryWidth} />
        ))}
      </View>

      <Text accessibilityRole="header" style={styles.heading}>
        Discover something new
      </Text>
      <View style={styles.discoverRow}>
        {feed.discoverSomethingNew.map((card) => (
          <Button
            key={card.id}
            accessibilityLabel={card.title}
            style={styles.discoverCard}
            onPress={() => openResults(card.query)}
          >
            <Image source={IMAGE_ASSETS[card.imageKey]} style={StyleSheet.absoluteFill} />
            <Text style={styles.discoverTitle}>{card.title}</Text>
          </Button>
        ))}
      </View>

      <Text accessibilityRole="header" style={styles.heading}>
        Browse all
      </Text>
    </>
  );
}

export default function SearchHome() {
  const { width } = useWindowDimensions();
  const categoryWidth = (width - 3 * 16) / 2;
  const {
    data: feed,
    error,
    refetch,
  } = useQuery({
    queryKey: ['discover'],
    queryFn: fetchDiscover,
  });

  if (!feed) {
    return <LoadState error={error} retry={refetch} />;
  }

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <FlatList
        data={feed.browseAll}
        keyExtractor={(category) => category.id}
        numColumns={2}
        contentContainerStyle={styles.content}
        columnWrapperStyle={styles.grid}
        ListHeaderComponent={<DiscoverHeader feed={feed} categoryWidth={categoryWidth} />}
        renderItem={({ item: category }) => (
          <CategoryTile category={category} width={categoryWidth} style={styles.largeCategory} />
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 120 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: {
    minWidth: 32,
    minHeight: 32,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontSize: 18, color: 'black' },
  title: { flex: 1, color: 'white', fontSize: 24, fontWeight: '700', letterSpacing: -0.6 },
  camera: {
    width: 44,
    height: 44,
    marginRight: -2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  search: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    minHeight: 48,
    backgroundColor: 'white',
    borderRadius: 6,
    borderCurve: 'continuous',
  },
  placeholder: { flex: 1, color: 'black', fontSize: 16 },
  heading: {
    color: 'white',
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.6,
    lineHeight: 24,
    marginVertical: 16,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  category: {
    minHeight: 64,
    padding: 8,
    paddingRight: 54,
    borderRadius: 4,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  largeCategory: { minHeight: 106, marginBottom: 16 },
  largeArtwork: { bottom: 18, width: 60, height: 60 },
  categoryArtwork: {
    position: 'absolute',
    width: 56,
    height: 56,
    bottom: 0,
    right: -8,
    borderRadius: 3,
    transform: [{ rotate: '25deg' }],
  },
  categoryTitle: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: 'white' },
  discoverRow: { flexDirection: 'row', gap: 16, marginTop: 4 },
  discoverCard: {
    flex: 1,
    aspectRatio: 330 / 574,
    justifyContent: 'flex-end',
    paddingLeft: 12,
    paddingRight: 4,
    paddingBottom: 12,
    borderRadius: 9,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  discoverTitle: { color: 'white', fontSize: 13, fontWeight: '700' },
});
