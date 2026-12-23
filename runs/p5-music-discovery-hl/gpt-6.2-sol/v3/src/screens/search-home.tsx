import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconButton } from '@/components/ui/icon-button';
import { LoadStatus } from '@/components/ui/load-status';
import { TouchButton } from '@/components/ui/touch-button';
import { fetchDiscover } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { BrowseCategoryTile } from '@/types/music';

export function SearchHome({ openSearch }: { openSearch: (query?: string) => void }) {
  const discover = useQuery({ queryKey: ['discover'], queryFn: fetchDiscover });
  const content = discover.data;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          {content && (
            <View
              accessible
              accessibilityLabel={content.viewer.displayName}
              style={[styles.avatar, { backgroundColor: content.viewer.avatarBgColor }]}
            >
              <Text style={styles.initial}>{content.viewer.initial}</Text>
            </View>
          )}
          <Text accessibilityRole="header" style={styles.title}>Search</Text>
          <IconButton
            name="camera" label="Camera" size={26}
            onPress={() => Alert.alert('Camera', 'Camera search is unavailable in this preview.')}
          />
        </View>

        {content ? (
          <>
            <TouchButton onPress={() => openSearch()} style={styles.search}>
              <SymbolView name="magnifyingglass" size={23} tintColor="#080808" />
              <Text style={styles.searchText}>{content.searchPlaceholder}</Text>
            </TouchButton>

            <BrowseGrid title="Start browsing" tiles={content.startBrowsing} openSearch={openSearch} />

            <View style={styles.section}>
              <Text accessibilityRole="header" style={styles.heading}>Discover something new</Text>
              <View style={styles.discoverCards}>
                {content.discoverSomethingNew.map((card) => (
                  <TouchButton
                    key={card.id}
                    accessibilityLabel={card.title}
                    style={styles.discoverCard}
                    onPress={() => openSearch(card.query)}
                  >
                    <Image source={IMAGE_ASSETS[card.imageKey]} style={StyleSheet.absoluteFill} />
                    <LinearGradient colors={['transparent', '#0009']} style={styles.cardShade} />
                    <Text style={styles.discoverLabel}>{card.title}</Text>
                  </TouchButton>
                ))}
              </View>
            </View>

            <BrowseGrid title="Browse all" tiles={content.browseAll} openSearch={openSearch} tall />
          </>
        ) : (
          <LoadStatus
            message={discover.isError ? 'Unable to load discovery.' : undefined}
            retry={() => void discover.refetch()}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function BrowseGrid({
  title, tiles, openSearch, tall,
}: {
  title: string;
  tiles: BrowseCategoryTile[];
  openSearch: (query: string) => void;
  tall?: boolean;
}) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>{title}</Text>
      <View style={styles.browseGrid}>
        {tiles.map((tile) => (
          <TouchButton
            key={tile.id}
            accessibilityLabel={tile.title}
            onPress={() => openSearch(tile.query)}
            style={[styles.tile, tall && styles.tallTile, { backgroundColor: tile.backgroundColor }]}
          >
            <Image
              source={IMAGE_ASSETS[tile.imageKey]}
              style={[styles.tileImage, tall && styles.tallTileImage]}
            />
            <Text style={styles.tileLabel}>{tile.title}</Text>
          </TouchButton>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 104 },
  header: { minHeight: 44, flexDirection: 'row', gap: 8, alignItems: 'center', marginBottom: 14 },
  avatar: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  initial: { color: '#111', fontSize: 18, fontWeight: '500' },
  title: { flex: 1, color: colors.textPrimary, fontSize: 24, fontWeight: '700', letterSpacing: -0.5 },
  search: {
    minHeight: 48, paddingHorizontal: 16, paddingVertical: 8, gap: 10,
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FCFCFC',
    borderRadius: 7, borderCurve: 'continuous',
  },
  searchText: { color: '#080808', flex: 1, fontSize: 16 },
  section: { marginTop: 16, gap: 16 },
  heading: { color: colors.textPrimary, fontSize: 20, fontWeight: '700', letterSpacing: -0.35 },
  browseGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  tile: { flexBasis: '47%', flexGrow: 1, minHeight: 64, overflow: 'hidden', borderRadius: 5, borderCurve: 'continuous' },
  tallTile: { minHeight: 106 },
  tileLabel: { color: colors.textPrimary, fontSize: 16, fontWeight: '700', padding: 8, paddingTop: 10, marginRight: 42 },
  tileImage: {
    position: 'absolute', width: 56, height: 56, right: -8, bottom: -1,
    borderRadius: 4, borderCurve: 'continuous', transform: [{ rotate: '25deg' }],
  },
  tallTileImage: { bottom: 17 },
  discoverCards: { flexDirection: 'row', gap: 16, marginTop: 4 },
  discoverCard: {
    flex: 1, aspectRatio: 330 / 574, justifyContent: 'flex-end',
    borderRadius: 9, borderCurve: 'continuous', overflow: 'hidden',
  },
  cardShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '52%' },
  discoverLabel: {
    color: colors.textPrimary, fontSize: 13, fontWeight: '700',
    paddingLeft: 12, paddingRight: 5, paddingBottom: 14,
  },
});
