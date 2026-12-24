import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PillButton } from '@/components/ui/pill-button';
import { useDiscoveryHome } from '@/hooks/use-music';
import { useTabClearance } from '@/hooks/use-tab-clearance';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing } from '@/theme';
import type { BrowseCategoryTile, DiscoverCard } from '@/types/music';

const CATEGORY_GAP = 15;

function openSearch(query?: string) {
  void Haptics.selectionAsync();

  if (query === undefined) {
    router.push('/search/results');
  } else {
    router.push({ pathname: '/search/results', params: { q: query } });
  }
}

function openCamera() {
  void Haptics.selectionAsync();
  Alert.alert('Camera');
}

export default function SearchHome() {
  const { data: discovery, isPending, isError, refetch } = useDiscoveryHome();
  const tabClearance = useTabClearance();

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: tabClearance }]}>
        <View style={styles.topBar}>
          {discovery && (
            <View
              accessible
              accessibilityLabel={discovery.viewer.displayName}
              accessibilityRole="image"
              style={[styles.avatar, { backgroundColor: discovery.viewer.avatarBgColor }]}
            >
              <Text style={styles.initial}>{discovery.viewer.initial}</Text>
            </View>
          )}
          <Text accessibilityRole="header" style={styles.title}>Search</Text>
          <Pressable
            accessibilityLabel="Camera"
            accessibilityRole="button"
            onPress={openCamera}
            style={({ pressed }) => [styles.camera, pressed && styles.pressed]}
          >
            <SymbolView name="camera" size={24} tintColor={colors.textPrimary} />
          </Pressable>
        </View>

        {isPending && <ActivityIndicator accessibilityLabel="Loading discovery" color={colors.textPrimary} />}
        {isError && !discovery && (
          <View style={styles.loadError}>
            <Text accessibilityRole="alert" style={styles.message}>Unable to load discovery.</Text>
            <PillButton label="Try again" onPress={() => void refetch()} />
          </View>
        )}

        {discovery && (
          <>
            <Pressable
              accessibilityLabel={discovery.searchPlaceholder}
              accessibilityRole="button"
              onPress={() => openSearch()}
              style={({ pressed }) => [styles.entry, pressed && styles.pressed]}
              testID="search-entry"
            >
              <SymbolView name="magnifyingglass" size={22} weight="semibold" tintColor="#000000" />
              <Text style={styles.entryText}>{discovery.searchPlaceholder}</Text>
            </Pressable>

            <BrowseSection title="Start browsing" tiles={discovery.startBrowsing} />
            <DiscoverSection cards={discovery.discoverSomethingNew} />
            <BrowseSection title="Browse all" tiles={discovery.browseAll} tall />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function BrowseSection({ title, tiles, tall = false }: {
  title: string;
  tiles: BrowseCategoryTile[];
  tall?: boolean;
}) {
  const { width } = useWindowDimensions();
  const tileWidth = (width - 2 * spacing.lg - CATEGORY_GAP) / 2;

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
      <View style={[styles.categoryGrid, tall && styles.tallGrid]}>
        {tiles.map((tile) => (
          <Pressable
            key={tile.id}
            accessibilityLabel={tile.title}
            accessibilityRole="button"
            onPress={() => openSearch(tile.query)}
            style={({ pressed }) => [
              styles.category,
              tall && styles.tallCategory,
              { width: tileWidth, backgroundColor: tile.backgroundColor },
              pressed && styles.pressed,
            ]}
          >
            {tall && (
              <LinearGradient
                colors={['transparent', 'rgba(0, 0, 0, 0.36)']}
                style={StyleSheet.absoluteFill}
              />
            )}
            <Image
              source={IMAGE_ASSETS[tile.imageKey]}
              style={[styles.categoryArtwork, tall && styles.tallArtwork]}
            />
            <Text style={[styles.categoryTitle, tall && styles.tallTitle]}>{tile.title}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function DiscoverSection({ cards }: { cards: DiscoverCard[] }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>Discover something new</Text>
      <View style={styles.discoverRow}>
        {cards.map((card) => (
          <Pressable
            key={card.id}
            accessibilityLabel={card.title}
            accessibilityRole="button"
            onPress={() => openSearch(card.query)}
            style={({ pressed }) => [styles.discoverCard, pressed && styles.pressed]}
          >
            <Image source={IMAGE_ASSETS[card.imageKey]} style={StyleSheet.absoluteFill} />
            <LinearGradient
              colors={['transparent', 'rgba(0, 0, 0, 0.72)']}
              locations={[0.48, 1]}
              style={StyleSheet.absoluteFill}
            />
            <Text numberOfLines={2} style={styles.discoverTitle}>{card.title}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing.lg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
    minHeight: 44,
  },
  avatar: {
    width: 33,
    height: 33,
    borderRadius: 17,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    color: '#000000',
    fontSize: 16,
    fontWeight: '700',
  },
  title: {
    flex: 1,
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  camera: {
    width: 44,
    minHeight: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  entry: {
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.textPrimary,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    marginBottom: spacing.xl,
  },
  entryText: {
    flex: 1,
    color: '#000000',
    fontSize: 16,
    fontWeight: '700',
  },
  section: {
    gap: spacing.md,
    marginBottom: spacing.xxl,
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: CATEGORY_GAP,
    rowGap: 14,
  },
  tallGrid: {
    rowGap: CATEGORY_GAP,
  },
  category: {
    minHeight: 66,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    overflow: 'hidden',
    padding: spacing.md,
  },
  tallCategory: {
    minHeight: 107,
  },
  categoryArtwork: {
    width: 64,
    height: 64,
    position: 'absolute',
    bottom: -14,
    right: -9,
    borderRadius: 3,
    borderCurve: 'continuous',
    transform: [{ rotate: '25deg' }],
  },
  tallArtwork: {
    width: 78,
    height: 78,
    bottom: -9,
    right: -9,
  },
  categoryTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    maxWidth: '76%',
  },
  tallTitle: {
    maxWidth: '100%',
  },
  discoverRow: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  discoverCard: {
    flex: 1,
    aspectRatio: 110 / 191,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  discoverTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.76,
  },
  loadError: {
    gap: spacing.md,
  },
  message: {
    color: colors.textSecondary,
  },
});
