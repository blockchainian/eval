import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LoadFeedback } from '@/components/music/load-feedback';
import { IconButton, selectWithHaptics } from '@/components/music/music-controls';
import { fetchDiscover } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

function openSearch(query?: string) {
  router.push({ pathname: '/search/results', params: query ? { q: query } : {} });
}

function CategoryGrid({ tiles, tall }: { tiles: BrowseCategoryTile[]; tall?: boolean }) {
  return (
    <View style={styles.grid}>
      {tiles.map((tile) => (
        <View key={tile.id} style={styles.gridCell}>
          <Pressable accessibilityRole="button" onPress={() => selectWithHaptics(() => openSearch(tile.query))}
            style={({ pressed }) => [
              styles.tile, tall && styles.tallTile, { backgroundColor: tile.backgroundColor },
              pressed && styles.pressed,
            ]}>
            {tall && <LinearGradient colors={['transparent', '#00000060']} style={StyleSheet.absoluteFill} />}
            <Image source={IMAGE_ASSETS[tile.imageKey]} style={styles.tileArtwork} />
            <Text style={styles.tileLabel}>{tile.title}</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

export default function SearchDiscoverScreen() {
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['discover'], queryFn: fetchDiscover });
  const { bottom } = useSafeAreaInsets();

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.topBar}>
        {data && <View style={[styles.avatar, { backgroundColor: data.viewer.avatarBgColor }]}
          accessible accessibilityLabel={data.viewer.displayName}>
          <Text style={styles.avatarInitial}>{data.viewer.initial}</Text>
        </View>}
        <Text accessibilityRole="header" style={styles.heading}>Search</Text>
        <IconButton icon="camera" label="Camera" size={24} style={styles.camera}
          onPress={() => Alert.alert('Camera', 'Scan a music code.')} />
      </View>

      {isPending && <LoadFeedback />}
      {isError && <LoadFeedback message="Unable to load discovery." retry={() => void refetch()} />}
      {data && (
        <FlatList data={[] as never[]} renderItem={() => null}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.discoverContent, { paddingBottom: bottom + 58 }]}
          ListHeaderComponent={
            <>
              <Pressable accessibilityRole="button" onPress={() => selectWithHaptics(() => openSearch())}
                style={({ pressed }) => [styles.searchEntry, pressed && styles.pressed]}>
                <SymbolView name="magnifyingglass" size={23} tintColor="#141115" />
                <Text style={styles.searchLabel}>{data.searchPlaceholder}</Text>
              </Pressable>

              <Text accessibilityRole="header" style={styles.sectionTitle}>Start browsing</Text>
              <CategoryGrid tiles={data.startBrowsing} />

              <Text accessibilityRole="header" style={styles.sectionTitle}>Discover something new</Text>
              <View style={styles.discoverCards}>
                {data.discoverSomethingNew.map((card) => (
                  <Pressable key={card.id} accessibilityRole="button"
                    onPress={() => selectWithHaptics(() => openSearch(card.query))}
                    style={({ pressed }) => [styles.discoverCard, pressed && styles.pressed]}>
                    <Image source={IMAGE_ASSETS[card.imageKey]} style={StyleSheet.absoluteFill} />
                    <LinearGradient colors={['transparent', '#000000BB']} style={styles.scrim} />
                    <Text style={styles.discoverTitle}>{card.title}</Text>
                  </Pressable>
                ))}
              </View>

              <Text accessibilityRole="header" style={styles.sectionTitle}>Browse all</Text>
              <CategoryGrid tiles={data.browseAll} tall />
            </>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  topBar: { minHeight: 56, marginHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 33, height: 33, borderRadius: 17, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { color: '#000', fontSize: 16, fontWeight: '700' },
  heading: { color: '#fff', fontSize: 24, fontWeight: '700', flex: 1 },
  camera: { marginRight: -10 },
  discoverContent: { paddingHorizontal: 16, paddingTop: 8 },
  searchEntry: {
    backgroundColor: '#fff', minHeight: 48, borderRadius: 6, borderCurve: 'continuous',
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 10,
  },
  searchLabel: { flex: 1, color: '#141115', fontSize: 16, fontWeight: '700' },
  sectionTitle: { color: '#fff', fontSize: 20, fontWeight: '700', marginTop: 23, marginBottom: 13 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, marginHorizontal: -7.5 },
  gridCell: { width: '50%', paddingHorizontal: 7.5 },
  tile: { minHeight: 66, overflow: 'hidden', borderRadius: 6, borderCurve: 'continuous', padding: 10 },
  tallTile: { minHeight: 107 },
  tileLabel: { color: '#fff', fontWeight: '700', fontSize: 16, width: '65%' },
  tileArtwork: { position: 'absolute', width: 64, height: 64, right: -9, bottom: -8, transform: [{ rotate: '25deg' }] },
  discoverCards: { flexDirection: 'row', gap: 16 },
  discoverCard: {
    flex: 1, minHeight: 191, justifyContent: 'flex-end', padding: 8,
    borderRadius: 10, borderCurve: 'continuous', overflow: 'hidden',
  },
  scrim: { position: 'absolute', bottom: 0, left: 0, right: 0, height: '55%' },
  discoverTitle: { color: '#fff', fontWeight: '700', fontSize: 14 },
  pressed: { opacity: 0.7 },
});
