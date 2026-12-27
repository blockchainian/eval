import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IconButton } from '@/components/ui/icon-button';
import { StatusMessage } from '@/components/ui/status-message';
import { useTabBarInset } from '@/hooks/use-tab-bar-inset';
import { fetchDiscover } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type {
  BrowseCategoryTile,
  DiscoverCard,
  ViewerProfile,
} from '@/types/music';

export function SearchHomeScreen() {
  const { top: topInset } = useSafeAreaInsets();
  const tabBarInset = useTabBarInset();
  const {
    data: discover,
    isPending,
    refetch,
  } = useQuery({ queryKey: queryKeys.discover, queryFn: fetchDiscover });

  if (isPending) {
    return (
      <View style={styles.statusScreen}>
        <ActivityIndicator
          accessibilityLabel="Loading search"
          color={colors.textPrimary}
        />
      </View>
    );
  }

  if (!discover) {
    return (
      <View style={styles.statusScreen}>
        <StatusMessage
          title="Unable to load search"
          description="Check your connection and try again."
          onRetry={() => void refetch()}
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{
        paddingTop: topInset + spacing.lg,
        paddingBottom: tabBarInset + spacing.lg,
        paddingHorizontal: spacing.lg,
      }}
    >
      <SearchHomeHeader viewer={discover.viewer} />
      <SearchBarLink placeholder={discover.searchPlaceholder} />

      <SectionHeading>Start browsing</SectionHeading>
      <BrowseTileGrid browseTiles={discover.startBrowsing} size="compact" />

      <SectionHeading>Discover something new</SectionHeading>
      <View style={styles.discoverRow}>
        {discover.discoverSomethingNew.map((card) => (
          <DiscoverCardLink key={card.id} card={card} />
        ))}
      </View>

      <SectionHeading>Browse all</SectionHeading>
      <BrowseTileGrid browseTiles={discover.browseAll} size="tall" />
    </ScrollView>
  );
}

function SearchHomeHeader({ viewer }: { viewer: ViewerProfile }) {
  return (
    <View style={styles.header}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${viewer.displayName}'s avatar`}
        style={[styles.avatar, { backgroundColor: viewer.avatarBgColor }]}
      >
        <Text maxFontSizeMultiplier={1.3} style={styles.avatarInitial}>
          {viewer.initial}
        </Text>
      </View>

      <Text accessibilityRole="header" style={styles.screenTitle}>
        Search
      </Text>

      <IconButton
        symbolName="camera"
        symbolSize={29}
        color={colors.textPrimary}
        accessibilityLabel="Scan with camera"
        onPress={showCameraAlert}
      />
    </View>
  );
}

function SearchBarLink({ placeholder }: { placeholder: string }) {
  return (
    <HapticPressable
      accessibilityLabel={placeholder}
      accessibilityHint="Opens search"
      onPress={() => router.push('/search/results')}
      style={styles.searchBar}
    >
      <SymbolView
        name="magnifyingglass"
        size={27}
        tintColor={colors.textOnLight}
      />
      <Text style={styles.searchPlaceholder}>{placeholder}</Text>
    </HapticPressable>
  );
}

function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="header" style={styles.sectionHeading}>
      {children}
    </Text>
  );
}

interface BrowseTileGridProps {
  browseTiles: BrowseCategoryTile[];
  size: 'compact' | 'tall';
}

function BrowseTileGrid({ browseTiles, size }: BrowseTileGridProps) {
  return (
    <View style={styles.browseGrid}>
      {browseTiles.map((tile) => (
        <HapticPressable
          key={tile.id}
          accessibilityLabel={tile.title}
          onPress={() => openSearchResults(tile.query)}
          style={[
            styles.browseTile,
            size === 'compact' ? styles.compactTile : styles.tallTile,
            { backgroundColor: tile.backgroundColor },
          ]}
        >
          <Image
            source={IMAGE_ASSETS[tile.imageKey]}
            style={[
              styles.browseArt,
              size === 'compact' ? styles.compactArt : styles.tallArt,
            ]}
          />
          <Text style={styles.browseTitle}>{tile.title}</Text>
        </HapticPressable>
      ))}
    </View>
  );
}

function DiscoverCardLink({ card }: { card: DiscoverCard }) {
  return (
    <HapticPressable
      accessibilityLabel={card.title}
      onPress={() => openSearchResults(card.query)}
      style={styles.discoverCard}
    >
      <Image
        source={IMAGE_ASSETS[card.imageKey]}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['transparent', 'rgba(0, 0, 0, 0.45)']}
        locations={[0.6, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Text style={styles.discoverTitle}>{card.title}</Text>
    </HapticPressable>
  );
}

function openSearchResults(query: string): void {
  router.push({ pathname: '/search/results', params: { q: query } });
}

function showCameraAlert(): void {
  Alert.alert('Scan a code', 'Camera scanning is not available yet.');
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  statusScreen: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: colors.background,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    // The camera's 44pt touch target overhangs the 32pt avatar row.
    marginVertical: -6,
  },
  avatar: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  avatarInitial: {
    fontSize: 18,
    color: colors.textOnLight,
  },
  screenTitle: {
    ...typography.screenTitle,
    flex: 1,
    color: colors.textPrimary,
  },

  // Search bar
  searchBar: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.xl,
    paddingHorizontal: 14,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.searchBarSurface,
  },
  searchPlaceholder: {
    ...typography.body,
    flex: 1,
    color: colors.textOnLight,
  },

  sectionHeading: {
    ...typography.sectionTitle,
    marginVertical: spacing.lg,
    color: colors.textPrimary,
  },

  // Browse tiles
  browseGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
  },
  browseTile: {
    flexBasis: '40%',
    flexGrow: 1,
    paddingLeft: spacing.sm,
    paddingRight: 52,
    paddingVertical: spacing.sm,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  compactTile: {
    minHeight: 64,
  },
  tallTile: {
    minHeight: 106,
  },
  browseTitle: {
    ...typography.tileTitle,
    lineHeight: 22,
    color: colors.textPrimary,
  },
  browseArt: {
    position: 'absolute',
    borderRadius: radius.xs,
    transform: [{ rotate: '25deg' }],
  },
  compactArt: {
    top: 7,
    right: -11,
    width: 60,
    height: 60,
  },
  tallArt: {
    top: 29,
    right: -26,
    width: 72,
    height: 72,
  },

  // Discover cards
  discoverRow: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginTop: spacing.xs,
  },
  discoverCard: {
    flex: 1,
    minHeight: 191,
    justifyContent: 'flex-end',
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  discoverTitle: {
    ...typography.captionStrong,
    color: colors.textPrimary,
  },
});
