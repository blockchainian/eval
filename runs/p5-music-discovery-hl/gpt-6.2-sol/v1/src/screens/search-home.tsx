import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { Control, Icon, IconButton } from '@/components/ui/controls';
import { FeedState } from '@/components/ui/feed-state';
import { fetchDiscover } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

function openResults(q?: string) {
  router.push({ pathname: '/search/results', params: q === undefined ? {} : { q } });
}

function BrowseGrid({ tiles, tall = false }: { tiles: BrowseCategoryTile[]; tall?: boolean }) {
  return (
    <View style={styles.grid}>
      {tiles.map((tile) => (
        <Control
          key={tile.id}
          onPress={() => openResults(tile.query)}
          style={[styles.tile, { backgroundColor: tile.backgroundColor }, tall && styles.tallTile]}
        >
          <Image source={IMAGE_ASSETS[tile.imageKey]} style={[styles.tileArt, tall && styles.tallArt]} />
          <Text style={styles.tileTitle}>{tile.title}</Text>
        </Control>
      ))}
    </View>
  );
}

export default function SearchHome() {
  const query = useQuery({ queryKey: ['discover'], queryFn: fetchDiscover });
  const data = query.data;

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
      data={data ? ['browse', 'discover', 'all'] : []}
      keyExtractor={(section) => section}
      ListHeaderComponent={
        <>
          <View style={styles.header}>
            {data && (
              <View accessible accessibilityLabel={data.viewer.displayName} style={[styles.avatar, { backgroundColor: data.viewer.avatarBgColor }]}>
                <Text style={styles.initial}>{data.viewer.initial}</Text>
              </View>
            )}
            <Text accessibilityRole="header" style={styles.title}>Search</Text>
            <IconButton name="camera" size={29} label="Camera" onPress={() => Alert.alert('Camera', 'Scan a music code.')} />
          </View>
          {data && (
            <Control style={styles.search} onPress={() => openResults()}>
              <Icon name="magnifyingglass" size={26} color="#080808" />
              <Text style={styles.placeholder}>{data.searchPlaceholder}</Text>
            </Control>
          )}
        </>
      }
      ListEmptyComponent={<FeedState loading={query.isPending} message="Unable to load discovery." retry={() => void query.refetch()} />}
      renderItem={({ item }) => {
        if (!data) {
          return null;
        }
        if (item === 'discover') {
          return (
            <View style={styles.section}>
              <Text accessibilityRole="header" style={styles.heading}>Discover something new</Text>
              <View style={[styles.grid, styles.discover]}>
                {data.discoverSomethingNew.map((card) => (
                  <Control key={card.id} style={styles.card} onPress={() => openResults(card.query)}>
                    <Image source={IMAGE_ASSETS[card.imageKey]} style={StyleSheet.absoluteFill} />
                    <LinearGradient colors={['transparent', '#0009']} style={styles.cardShade} />
                    <Text style={styles.cardTitle}>{card.title}</Text>
                  </Control>
                ))}
              </View>
            </View>
          );
        }

        return (
          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.heading}>{item === 'browse' ? 'Start browsing' : 'Browse all'}</Text>
            <BrowseGrid tiles={item === 'browse' ? data.startBrowsing : data.browseAll} tall={item === 'all'} />
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 100 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, marginBottom: 14 },
  avatar: { minWidth: 32, minHeight: 32, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 18, color: '#080808' },
  title: { flex: 1, fontSize: 24, fontWeight: '700', letterSpacing: -0.6, color: colors.textPrimary },
  search: { minHeight: 48, paddingHorizontal: 16, paddingVertical: 8, borderCurve: 'continuous', borderRadius: 7, backgroundColor: colors.textPrimary, flexDirection: 'row', alignItems: 'center', gap: 6 },
  placeholder: { fontSize: 16, color: '#080808', flex: 1 },
  section: { marginTop: 16 },
  heading: { fontSize: 20, fontWeight: '700', letterSpacing: -0.5, color: colors.textPrimary, marginBottom: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  tile: { flexBasis: '47%', flexGrow: 1, minHeight: 64, borderRadius: 5, borderCurve: 'continuous', overflow: 'hidden', padding: 8, paddingTop: 10 },
  tileArt: { position: 'absolute', right: -10, top: 7, width: 55, height: 55, borderRadius: 3, transform: [{ rotate: '25deg' }] },
  tallTile: { minHeight: 106 },
  tallArt: { top: 24, width: 60, height: 76 },
  tileTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '700', maxWidth: '76%' },
  discover: { marginTop: 4, flexWrap: 'nowrap' },
  card: { flex: 1, aspectRatio: 330 / 574, minHeight: 150, borderRadius: 10, borderCurve: 'continuous', overflow: 'hidden', justifyContent: 'flex-end', paddingLeft: 12, paddingRight: 4, paddingBottom: 14 },
  cardShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '45%' },
  cardTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
});
