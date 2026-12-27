import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { CameraIcon, SearchIcon } from '@/components/ui/icons';
import { StatusMessage } from '@/components/ui/status-message';
import { BrowseTileGrid } from '@/features/discover/browse-tile-grid';
import { DiscoverCardRow } from '@/features/discover/discover-card-row';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { discoverQueryOptions } from '@/lib/api/catalog-queries';
import { colors, radius, spacing, typography } from '@/theme';
import type { DiscoverPayload, ViewerProfile } from '@/types/music';

export function DiscoverScreen() {
  const { data: discover, isPending, refetch } = useQuery(discoverQueryOptions());
  const { top } = useSafeAreaInsets();
  const tabBarHeight = useTabBarHeight();

  return (
    <ScrollView
      style={[styles.screen, { marginTop: top }]}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={{
        paddingTop: spacing.lg,
        paddingBottom: tabBarHeight + spacing.xxl,
      }}
    >
      <DiscoverHeader viewer={discover?.viewer} />

      {discover ? <DiscoverContent discover={discover} /> : null}

      {isPending ? <ActivityIndicator color={colors.accent} style={styles.loading} /> : null}

      {!discover && !isPending ? (
        <StatusMessage title="Unable to load discover feed." onRetry={() => void refetch()} />
      ) : null}
    </ScrollView>
  );
}

function DiscoverHeader({ viewer }: { viewer?: ViewerProfile }) {
  return (
    <View style={styles.header}>
      {viewer ? (
        <View
          accessible
          accessibilityLabel={viewer.displayName}
          style={[styles.avatar, { backgroundColor: viewer.avatarBgColor }]}
        >
          <Text maxFontSizeMultiplier={1.4} style={styles.avatarInitial}>
            {viewer.initial}
          </Text>
        </View>
      ) : null}

      <Text accessibilityRole="header" style={styles.title}>
        Search
      </Text>

      <HapticPressable
        accessibilityLabel="Open camera"
        onPress={() => Alert.alert('Camera', 'Scan a code to find music.')}
        style={styles.cameraButton}
      >
        <CameraIcon size={26} color={colors.textPrimary} />
      </HapticPressable>
    </View>
  );
}

function DiscoverContent({ discover }: { discover: DiscoverPayload }) {
  return (
    <>
      <HapticPressable
        accessibilityRole="search"
        accessibilityLabel={discover.searchPlaceholder}
        onPress={() => router.push('/search/results')}
        style={styles.searchBar}
      >
        <SearchIcon color={colors.searchBarText} />
        <Text style={styles.searchPlaceholder}>{discover.searchPlaceholder}</Text>
      </HapticPressable>

      <SectionTitle title="Start browsing" />
      <BrowseTileGrid tiles={discover.startBrowsing} tileHeight={64} onSelectQuery={openSearch} />

      <SectionTitle title="Discover something new" />
      <DiscoverCardRow cards={discover.discoverSomethingNew} onSelectQuery={openSearch} />

      <SectionTitle title="Browse all" />
      <BrowseTileGrid tiles={discover.browseAll} tileHeight={106} onSelectQuery={openSearch} />
    </>
  );
}

function SectionTitle({ title }: { title: string }) {
  return (
    <Text accessibilityRole="header" style={styles.sectionTitle}>
      {title}
    </Text>
  );
}

function openSearch(query: string) {
  router.push({ pathname: '/search/results', params: { q: query } });
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  avatar: {
    minWidth: 32,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  avatarInitial: {
    fontSize: 18,
    color: colors.onAccent,
  },
  title: {
    ...typography.screenTitle,
    flex: 1,
    color: colors.textPrimary,
  },
  cameraButton: {
    width: 44,
    height: 44,
    marginVertical: -6,
    marginRight: -2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    marginTop: 20,
    marginHorizontal: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderRadius: 6,
    borderCurve: 'continuous',
    backgroundColor: colors.searchBarBackground,
  },
  searchPlaceholder: {
    ...typography.body,
    flex: 1,
    color: colors.searchBarText,
  },
  sectionTitle: {
    ...typography.sectionTitle,
    lineHeight: 24,
    marginTop: spacing.lg,
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    color: colors.textPrimary,
  },
  loading: {
    marginTop: 64,
  },
});
