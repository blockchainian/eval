import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import {
  ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View,
  type PressableProps,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { fetchDiscover } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { BrowseCategoryTile, DiscoverPayload } from '@/types/music';

function openResults(query?: string) {
  if (query) {
    router.push({ pathname: '/search/results', params: { q: query } });
  } else {
    router.push('/search/results');
  }
}

function HomeButton({ style, onPress, ...props }: PressableProps) {
  const reducedMotion = useReducedMotion();

  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      onPress={(event) => {
        void Haptics.selectionAsync();
        onPress?.(event);
      }}
      style={(state) => [
        typeof style === 'function' ? style(state) : style,
        state.pressed && { opacity: 0.72 },
        state.pressed && !reducedMotion && { transform: [{ scale: 0.98 }] },
      ]}
    />
  );
}

function CategoryTile({ tile, children }: React.PropsWithChildren<{ tile: BrowseCategoryTile }>) {
  return (
    <HomeButton
      accessibilityLabel={tile.title}
      onPress={() => openResults(tile.query)}
      style={[styles.tile, { backgroundColor: tile.backgroundColor }]}
    >
      {children}
      <Image source={IMAGE_ASSETS[tile.imageKey]} style={styles.tileArt} />
      <Text style={styles.tileTitle}>{tile.title}</Text>
    </HomeButton>
  );
}

function SearchHeader({ feed }: { feed: DiscoverPayload }) {
  const { viewer, searchPlaceholder, startBrowsing, discoverSomethingNew } = feed;

  return (
    <>
      <View style={styles.topBar}>
        <View style={[styles.avatar, { backgroundColor: viewer.avatarBgColor }]}>
          <Text accessibilityLabel={viewer.displayName} maxFontSizeMultiplier={1.4} style={styles.initial}>
            {viewer.initial}
          </Text>
        </View>
        <Text accessibilityRole="header" style={styles.title}>Search</Text>
        <HomeButton
          accessibilityLabel="Camera"
          style={styles.camera}
          onPress={() => Alert.alert('Camera', 'Scan a code to find music.')}
        >
          <SymbolView name="camera" size={24} tintColor="white" />
        </HomeButton>
      </View>

      <HomeButton
        accessibilityLabel={searchPlaceholder}
        style={styles.searchBar}
        onPress={() => openResults()}
      >
        <SymbolView name="magnifyingglass" size={24} tintColor="black" weight="semibold" />
        <Text style={styles.placeholder}>{searchPlaceholder}</Text>
      </HomeButton>

      <Text accessibilityRole="header" style={styles.heading}>Start browsing</Text>
      <View style={styles.grid}>
        {startBrowsing.map((tile) => (
          <CategoryTile key={tile.id} tile={tile} />
        ))}
      </View>

      <Text accessibilityRole="header" style={styles.heading}>Discover something new</Text>
      <View style={styles.discoveryRow}>
        {discoverSomethingNew.map((card) => (
          <HomeButton
            key={card.id}
            style={styles.discoveryCard}
            accessibilityLabel={card.title}
            onPress={() => openResults(card.query)}
          >
            <Image source={IMAGE_ASSETS[card.imageKey]} style={StyleSheet.absoluteFill} />
            <LinearGradient colors={['transparent', '#000000CC']} style={styles.scrim} />
            <Text style={styles.cardTitle}>{card.title}</Text>
          </HomeButton>
        ))}
      </View>

      <Text accessibilityRole="header" style={styles.heading}>Browse all</Text>
    </>
  );
}

export default function SearchHome() {
  const { bottom } = useSafeAreaInsets();
  const { data: feed, error, refetch } = useQuery({
    queryKey: ['discover'],
    queryFn: fetchDiscover,
  });

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      {feed ? (
        <FlatList
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottom + 80 }}
          data={feed.browseAll}
          ListHeaderComponent={<SearchHeader feed={feed} />}
          numColumns={2}
          columnWrapperStyle={styles.tileRow}
          renderItem={({ item: tile }) => (
            <CategoryTile tile={tile}>
              <LinearGradient colors={[tile.backgroundColor, '#00000070']} style={StyleSheet.absoluteFill} />
            </CategoryTile>
          )}
        />
      ) : error ? (
        <HomeButton style={styles.retry} accessibilityLabel="Retry" onPress={() => refetch()}>
          <Text style={styles.heading}>Unable to load music. Retry</Text>
        </HomeButton>
      ) : (
        <ActivityIndicator color={colors.accent} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 5, marginBottom: 12 },
  avatar: {
    width: 33, height: 33, borderRadius: 17, borderCurve: 'continuous',
    justifyContent: 'center', alignItems: 'center',
  },
  initial: { color: 'black', fontSize: 16, fontWeight: '700' },
  title: { flex: 1, fontSize: 24, color: 'white', fontWeight: '800', letterSpacing: -0.5 },
  camera: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'white',
    paddingHorizontal: 12, paddingVertical: 8, minHeight: 48, borderRadius: 6, borderCurve: 'continuous',
  },
  placeholder: { flex: 1, fontSize: 16, fontWeight: '600', color: '#373438' },
  heading: {
    marginTop: 24, marginBottom: 14, fontSize: 20, color: 'white',
    fontWeight: '800', letterSpacing: -0.4,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 15, rowGap: 14 },
  tileRow: { gap: 15, marginBottom: 15, minHeight: 107 },
  tile: {
    flexBasis: '45%', flexGrow: 1, borderRadius: 6, borderCurve: 'continuous',
    minHeight: 66, overflow: 'hidden', padding: 10, paddingRight: 49,
  },
  tileArt: {
    position: 'absolute', width: 64, height: 64, right: -12, bottom: -12,
    transform: [{ rotate: '25deg' }],
  },
  tileTitle: { fontSize: 16, color: 'white', fontWeight: '800', letterSpacing: -0.3 },
  discoveryRow: { flexDirection: 'row', gap: 16 },
  discoveryCard: {
    flex: 1, minHeight: 191, justifyContent: 'flex-end', overflow: 'hidden',
    borderRadius: 10, borderCurve: 'continuous', paddingHorizontal: 8, paddingVertical: 12,
  },
  scrim: { position: 'absolute', bottom: 0, left: 0, right: 0, height: '48%' },
  cardTitle: { fontSize: 14, color: 'white', fontWeight: '700', letterSpacing: -0.3 },
  retry: { alignSelf: 'center', minHeight: 44 },
});
