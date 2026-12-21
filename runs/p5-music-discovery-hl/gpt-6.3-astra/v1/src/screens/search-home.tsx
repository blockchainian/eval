import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Action } from '@/components/ui/action';
import { fetchDiscover } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { BrowseCategoryTile, DiscoverPayload } from '@/types/music';

function search(q: string) {
  router.push({ pathname: '/search/results', params: { q } });
}

function Category({ tile, large = false }: { tile: BrowseCategoryTile; large?: boolean }) {
  return (
    <Action
      accessibilityLabel={tile.title}
      onPress={() => search(tile.query)}
      style={[styles.tile, { backgroundColor: tile.backgroundColor, minHeight: large ? 106 : 64 }]}
    >
      <Image source={IMAGE_ASSETS[tile.imageKey]} style={[styles.cover, large && styles.largeCover]} />
      <Text style={styles.tileTitle}>{tile.title}</Text>
    </Action>
  );
}

function DiscoverHeader({ data }: { data: DiscoverPayload }) {
  return (
    <View style={styles.header}>
      <View style={styles.row}>
        <View style={[styles.avatar, { backgroundColor: data.viewer.avatarBgColor }]}>
          <Text style={styles.initial}>{data.viewer.initial}</Text>
        </View>
        <Text accessibilityRole="header" style={styles.title}>Search</Text>
        <Action
          accessibilityLabel="Camera"
          hitSlop={6}
          style={styles.camera}
          onPress={() => Alert.alert('Camera', 'Scan a code to find music.')}
        >
          <SymbolView name="camera" size={28} tintColor="white" />
        </Action>
      </View>
      <Action
        accessibilityLabel={data.searchPlaceholder}
        style={[styles.row, styles.search]}
        onPress={() => router.push('/search/results')}
      >
        <SymbolView name="magnifyingglass" size={25} tintColor="black" />
        <Text style={styles.placeholder}>{data.searchPlaceholder}</Text>
      </Action>
      <Text accessibilityRole="header" style={styles.heading}>Start browsing</Text>
      <View style={styles.grid}>
        {data.startBrowsing.map(tile => <Category key={tile.id} tile={tile} />)}
      </View>
      <Text accessibilityRole="header" style={styles.heading}>Discover something new</Text>
      <View style={styles.cards}>
        {data.discoverSomethingNew.map(card => (
          <Action
            key={card.id}
            accessibilityLabel={card.title}
            onPress={() => search(card.query)}
            style={styles.card}
          >
            <Image source={IMAGE_ASSETS[card.imageKey]} style={StyleSheet.absoluteFill} />
            <LinearGradient colors={['transparent', '#00000080']} style={styles.shade} />
            <Text style={styles.caption}>{card.title}</Text>
          </Action>
        ))}
      </View>
      <Text accessibilityRole="header" style={styles.heading}>Browse all</Text>
    </View>
  );
}

export default function SearchHome() {
  const { data, isError, refetch } = useQuery({ queryKey: ['discover'], queryFn: fetchDiscover });

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {data ? (
        <FlatList
          data={data.browseAll}
          numColumns={2}
          contentContainerStyle={styles.feed}
          columnWrapperStyle={styles.grid}
          ListHeaderComponent={<DiscoverHeader data={data} />}
          renderItem={({ item }) => <Category tile={item} large />}
        />
      ) : isError ? (
        <Action onPress={() => refetch()} style={styles.retry}>
          <Text style={styles.heading}>Unable to load. Tap to retry.</Text>
        </Action>
      ) : (
        <ActivityIndicator color={colors.accent} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  feed: { padding: 16, paddingBottom: 112, gap: 16 },
  header: { gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 17, color: 'black' },
  title: { flex: 1, color: 'white', fontSize: 24, fontWeight: '700', letterSpacing: -0.6 },
  camera: { width: 40, minHeight: 32, alignItems: 'center', justifyContent: 'center' },
  search: {
    marginTop: 4,
    minHeight: 48,
    borderRadius: 6,
    borderCurve: 'continuous',
    paddingHorizontal: 16,
    backgroundColor: 'white',
  },
  placeholder: { flex: 1, fontSize: 16, color: 'black' },
  heading: { color: 'white', fontSize: 20, fontWeight: '700', letterSpacing: -0.6, lineHeight: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    borderRadius: 4,
    borderCurve: 'continuous',
    overflow: 'hidden',
    padding: 8,
    paddingRight: 56,
  },
  cover: {
    position: 'absolute',
    right: -9,
    top: 8,
    width: 56,
    height: 56,
    borderRadius: 3,
    transform: [{ rotate: '24deg' }],
  },
  largeCover: { top: 27, right: -16, width: 72, height: 72 },
  tileTitle: { fontSize: 16, fontWeight: '700', color: 'white', lineHeight: 22 },
  cards: { flexDirection: 'row', gap: 16, marginTop: 4 },
  card: {
    flex: 1,
    minHeight: 192,
    borderRadius: 9,
    borderCurve: 'continuous',
    overflow: 'hidden',
    justifyContent: 'flex-end',
    padding: 12,
  },
  shade: { ...StyleSheet.absoluteFill, top: '60%' },
  caption: { fontSize: 13, color: 'white', fontWeight: '700', letterSpacing: -0.25 },
  retry: { padding: 16 },
});
