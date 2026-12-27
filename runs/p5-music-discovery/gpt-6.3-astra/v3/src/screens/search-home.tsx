import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, Alert, FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MusicButton } from '@/components/music-controls';
import { fetchDiscover } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

export default function SearchHomeScreen() {
  const discovery = useQuery({ queryKey: ['discover'], queryFn: fetchDiscover });
  const feed = discovery.data;

  if (!feed) {
    return (
      <View style={styles.loading}>
        {discovery.isError ? (
          <MusicButton onPress={() => discovery.refetch()}>
            <Text style={styles.tileTitle}>Unable to load. Try again</Text>
          </MusicButton>
        ) : <ActivityIndicator color={colors.accent} />}
      </View>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <FlatList
        data={feed.browseAll}
        numColumns={2}
        columnWrapperStyle={styles.categories}
        contentContainerStyle={styles.content}
        renderItem={({ item }) => <CategoryCard tile={item} size="large" />}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <View style={[styles.avatar, { backgroundColor: feed.viewer.avatarBgColor }]}>
                <Text accessibilityLabel={feed.viewer.displayName} style={styles.initial}>{feed.viewer.initial}</Text>
              </View>
              <Text accessibilityRole="header" style={styles.title}>Search</Text>
              <MusicButton accessibilityLabel="Camera" style={styles.camera} onPress={() => Alert.alert('Camera')}>
                <SymbolView name="camera" size={28} weight="medium" tintColor="white" />
              </MusicButton>
            </View>

            <MusicButton style={styles.search} accessibilityLabel={feed.searchPlaceholder} onPress={() => router.push('/search/results')}>
              <SymbolView name="magnifyingglass" size={24} tintColor="black" />
              <Text style={styles.placeholder}>{feed.searchPlaceholder}</Text>
            </MusicButton>

            <Text accessibilityRole="header" style={styles.heading}>Start browsing</Text>
            <View style={styles.categories}>
              {feed.startBrowsing.map(tile => <CategoryCard key={tile.id} tile={tile} />)}
            </View>

            <Text accessibilityRole="header" style={styles.heading}>Discover something new</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.discover}>
              {feed.discoverSomethingNew.map(card => (
                <MusicButton key={card.id} style={styles.preview} onPress={() => openResults(card.query)} accessibilityLabel={card.title}>
                  <Image source={IMAGE_ASSETS[card.imageKey]} style={StyleSheet.absoluteFill} />
                  <Text style={styles.caption}>{card.title}</Text>
                </MusicButton>
              ))}
            </ScrollView>

            <Text accessibilityRole="header" style={styles.heading}>Browse all</Text>
          </>
        }
      />
    </SafeAreaView>
  );
}

function CategoryCard({ tile, size = 'small' }: { tile: BrowseCategoryTile; size?: 'small' | 'large' }) {
  return (
    <MusicButton
      style={[styles.tile, { backgroundColor: tile.backgroundColor }, size === 'large' && styles.browseCard]}
      accessibilityLabel={tile.title}
      onPress={() => openResults(tile.query)}
    >
      <Image source={IMAGE_ASSETS[tile.imageKey]} style={[styles.art, size === 'large' && styles.browseArt]} />
      <Text style={styles.tileTitle}>{tile.title}</Text>
    </MusicButton>
  );
}

function openResults(query: string) {
  router.push({ pathname: '/search/results', params: { q: query } });
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 16, paddingBottom: 110 },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 64, gap: 8 },
  avatar: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 17, color: 'black' },
  camera: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, color: 'white', fontSize: 24, fontWeight: '700', letterSpacing: -0.9 },
  search: {
    marginTop: 4, minHeight: 48, backgroundColor: 'white', paddingHorizontal: 16, gap: 8,
    borderRadius: 6, borderCurve: 'continuous', flexDirection: 'row', alignItems: 'center',
  },
  placeholder: { flex: 1, fontSize: 16, color: 'black' },
  heading: { marginVertical: 16, fontSize: 20, lineHeight: 24, fontWeight: '700', letterSpacing: -0.6, color: 'white' },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  tile: {
    flexBasis: '45%', flexGrow: 1, minHeight: 64,
    padding: 8, borderRadius: 4, borderCurve: 'continuous', overflow: 'hidden',
  },
  tileTitle: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: 'white', width: '71%', letterSpacing: -0.2 },
  art: { position: 'absolute', width: 58, height: 58, right: -10, top: 8, transform: [{ rotate: '24deg' }], borderRadius: 3 },
  browseCard: { minHeight: 106, marginBottom: 16 },
  browseArt: { top: 26 },
  discover: { gap: 16, paddingTop: 4 },
  preview: {
    width: 110, minHeight: 191, borderRadius: 10, borderCurve: 'continuous',
    overflow: 'hidden', justifyContent: 'flex-end', padding: 12, paddingRight: 4,
  },
  caption: { color: 'white', fontSize: 13, fontWeight: '700', letterSpacing: -0.2 },
});
