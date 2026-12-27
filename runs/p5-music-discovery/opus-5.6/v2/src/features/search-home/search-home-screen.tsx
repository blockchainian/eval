import { use } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { ErrorStatus, LoadingStatus } from '@/components/ui/load-status';
import { BrowseSection } from '@/features/search-home/browse-section';
import { DiscoverSection } from '@/features/search-home/discover-section';
import { SearchHomeHeader } from '@/features/search-home/search-home-header';
import { fetchDiscover } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors, radius, spacing } from '@/theme';
import type { DiscoverPayload } from '@/types/music';

export function SearchHomeScreen() {
  const discoverQuery = useQuery({
    queryKey: queryKeys.discover,
    queryFn: fetchDiscover,
  });
  const insets = useSafeAreaInsets();
  const tabBarHeight = use(BottomTabBarHeightContext) ?? insets.bottom;

  // The automatic content inset already covers the bottom safe area.
  const tabBarOverlap = tabBarHeight - insets.bottom;

  return (
    <ScrollView
      contentContainerStyle={[
        styles.content,
        { paddingBottom: tabBarOverlap + spacing.lg },
      ]}
      contentInsetAdjustmentBehavior="automatic"
      style={styles.screen}
    >
      {discoverQuery.data ? (
        <SearchHomeContent discoverPayload={discoverQuery.data} />
      ) : discoverQuery.isError ? (
        <ErrorStatus
          title="Couldn't load Search"
          onRetry={() => discoverQuery.refetch()}
        />
      ) : (
        <LoadingStatus />
      )}
    </ScrollView>
  );
}

interface SearchHomeContentProps {
  discoverPayload: DiscoverPayload;
}

function SearchHomeContent({ discoverPayload }: SearchHomeContentProps) {
  return (
    <>
      <SearchHomeHeader viewer={discoverPayload.viewer} />
      <SearchBarLink placeholder={discoverPayload.searchPlaceholder} />

      <BrowseSection
        title="Start browsing"
        tiles={discoverPayload.startBrowsing}
        tileHeight="short"
      />
      <DiscoverSection cards={discoverPayload.discoverSomethingNew} />
      <BrowseSection
        title="Browse all"
        tiles={discoverPayload.browseAll}
        tileHeight="tall"
      />
    </>
  );
}

interface SearchBarLinkProps {
  placeholder: string;
}

function SearchBarLink({ placeholder }: SearchBarLinkProps) {
  return (
    <HapticPressable
      accessibilityLabel={placeholder}
      onPress={() => router.push('/search/results')}
      style={styles.searchBar}
    >
      <SymbolView
        name="magnifyingglass"
        size={22}
        tintColor={colors.textOnLight}
      />
      <Text style={styles.searchPlaceholder}>{placeholder}</Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    gap: spacing.lg,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    // Adds to the content gap for the 20pt between header and search bar.
    marginTop: spacing.xs,
    paddingHorizontal: 17,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.textPrimary,
  },
  searchPlaceholder: {
    flex: 1,
    fontSize: 16,
    color: colors.textOnLight,
  },
});
