import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Artwork, Feedback, Heading, Icon, IconButton, Tap } from '@/components/ui/music-ui';
import { fetchDiscover } from '@/lib/api/client';
import { colors } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

function BrowseGrid({ tiles, onSearch, tall }: {
  tiles: BrowseCategoryTile[];
  onSearch: (query: string) => void;
  tall?: boolean;
}) {
  return (
    <View style={styles.grid}>
      {tiles.map((tile) => (
        <View key={tile.id} style={styles.column}>
          <Tap
            haptic
            onPress={() => onSearch(tile.query)}
            style={[styles.tile, tall && styles.tallTile, { backgroundColor: tile.backgroundColor }]}
          >
            {tall && <LinearGradient colors={['transparent', '#00000055']} style={StyleSheet.absoluteFill} />}
            <Artwork imageKey={tile.imageKey} style={[styles.tileImage, tall && styles.tallImage]} />
            <Text style={styles.tileTitle}>{tile.title}</Text>
          </Tap>
        </View>
      ))}
    </View>
  );
}

export default function SearchHome({ onSearch }: { onSearch: (query?: string) => void }) {
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['discover'], queryFn: fetchDiscover });

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.top}>
          {data && (
            <View accessible accessibilityLabel={data.viewer.displayName} style={[styles.avatar, { backgroundColor: data.viewer.avatarBgColor }]}>
              <Text style={styles.initial}>{data.viewer.initial}</Text>
            </View>
          )}
          <Heading style={styles.title}>Search</Heading>
          <IconButton label="Camera" name="camera" size={24} onPress={() => Alert.alert('Camera', 'Scan a music code to search.')} />
        </View>
        {data ? (
          <>
            <Tap haptic onPress={() => onSearch()} style={styles.search}>
              <Icon name="magnifyingglass" color="#000" />
              <Text style={styles.placeholder}>{data.searchPlaceholder}</Text>
            </Tap>
            <View style={styles.section}>
              <Heading>Start browsing</Heading>
              <BrowseGrid tiles={data.startBrowsing} onSearch={onSearch} />
            </View>
            <View style={styles.section}>
              <Heading>Discover something new</Heading>
              <View style={styles.cards}>
                {data.discoverSomethingNew.map((card) => (
                  <Tap key={card.id} haptic onPress={() => onSearch(card.query)} style={styles.card}>
                    <Artwork imageKey={card.imageKey} style={StyleSheet.absoluteFill} />
                    <LinearGradient colors={['transparent', '#000000BA']} style={styles.scrim} />
                    <Text style={styles.cardTitle}>{card.title}</Text>
                  </Tap>
                ))}
              </View>
            </View>
            <View style={styles.section}>
              <Heading>Browse all</Heading>
              <BrowseGrid tiles={data.browseAll} onSearch={onSearch} tall />
            </View>
          </>
        ) : <Feedback loading={isPending} message="Unable to load discovery." retry={isError ? refetch : undefined} />}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingBottom: 92, gap: 24 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: -12 },
  avatar: { width: 33, height: 33, borderRadius: 17, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  initial: { color: '#000', fontSize: 16, fontWeight: '700' },
  title: { flex: 1, fontSize: 24 },
  search: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFF', borderRadius: 6, borderCurve: 'continuous' },
  placeholder: { color: '#000', fontSize: 16, fontWeight: '700', flex: 1 },
  section: { gap: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -7.5, rowGap: 14 },
  column: { width: '50%', paddingHorizontal: 7.5 },
  tile: { minHeight: 66, overflow: 'hidden', borderRadius: 6, borderCurve: 'continuous', padding: 10, paddingRight: 51 },
  tallTile: { minHeight: 107 },
  tileImage: { width: 64, height: 64, position: 'absolute', right: -9, bottom: -16, transform: [{ rotate: '25deg' }], borderRadius: 4, borderCurve: 'continuous' },
  tallImage: { width: 82, height: 82, bottom: -14 },
  tileTitle: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  cards: { flexDirection: 'row', gap: 16 },
  card: { flex: 1, minHeight: 191, overflow: 'hidden', borderRadius: 10, borderCurve: 'continuous', justifyContent: 'flex-end', padding: 9 },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '60%' },
  cardTitle: { color: '#FFF', fontWeight: '700', fontSize: 14 },
});
