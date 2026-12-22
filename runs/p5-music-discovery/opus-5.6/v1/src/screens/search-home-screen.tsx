import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LoadingIndicator } from '@/components/ui/loading-indicator';
import { StatusMessage } from '@/components/ui/status-message';
import { BrowseAllCard } from '@/features/discover/browse-all-card';
import { DiscoverNewCard } from '@/features/discover/discover-new-card';
import { SearchEntryBar } from '@/features/discover/search-entry-bar';
import { SearchHomeTopBar } from '@/features/discover/search-home-top-bar';
import { StartBrowsingCard } from '@/features/discover/start-browsing-card';
import { TwoColumnGrid } from '@/features/discover/two-column-grid';
import { useTabBarInset } from '@/hooks/use-tab-bar-inset';
import { discoverQueryOptions } from '@/lib/api/queries';
import { colors, layout, spacing, typography } from '@/theme';
import type { DiscoverPayload } from '@/types/music';

function openSearchResults(query: string): void {
  router.push({ pathname: '/search/results', params: { q: query } });
}

export function SearchHomeScreen() {
  const insets = useSafeAreaInsets();
  const tabBarInset = useTabBarInset();
  const discoverQuery = useQuery(discoverQueryOptions());

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <SearchHomeTopBar viewer={discoverQuery.data?.viewer} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: tabBarInset + spacing.xxl },
        ]}
      >
        {discoverQuery.isPending ? <LoadingIndicator /> : null}

        {discoverQuery.isLoadingError ? (
          <StatusMessage
            heading="Unable to load search."
            description="Check your connection and try again."
            onRetry={() => void discoverQuery.refetch()}
          />
        ) : null}

        {discoverQuery.data ? (
          <DiscoverSections discover={discoverQuery.data} />
        ) : null}
      </ScrollView>
    </View>
  );
}

function DiscoverSections({ discover }: { discover: DiscoverPayload }) {
  return (
    <>
      <SearchEntryBar
        placeholder={discover.searchPlaceholder}
        onPress={() => router.push('/search/results')}
      />

      <DiscoverSection heading="Start browsing">
        <TwoColumnGrid
          categories={discover.startBrowsing}
          renderCategory={(category) => (
            <StartBrowsingCard
              category={category}
              onPress={() => openSearchResults(category.query)}
            />
          )}
        />
      </DiscoverSection>

      <DiscoverSection heading="Discover something new">
        <View style={styles.discoverRow}>
          {discover.discoverSomethingNew.map((discoverCard) => (
            <DiscoverNewCard
              key={discoverCard.id}
              discoverCard={discoverCard}
              onPress={() => openSearchResults(discoverCard.query)}
            />
          ))}
        </View>
      </DiscoverSection>

      <DiscoverSection heading="Browse all">
        <TwoColumnGrid
          categories={discover.browseAll}
          renderCategory={(category) => (
            <BrowseAllCard
              category={category}
              onPress={() => openSearchResults(category.query)}
            />
          )}
        />
      </DiscoverSection>
    </>
  );
}

interface DiscoverSectionProps {
  heading: string;
  children: ReactNode;
}

function DiscoverSection({ heading, children }: DiscoverSectionProps) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionHeading}>
        {heading}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    gap: 28,
    paddingHorizontal: layout.screenGutter,
    paddingTop: spacing.sm,
  },
  section: {
    gap: 14,
  },
  sectionHeading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  discoverRow: {
    flexDirection: 'row',
    gap: 16,
  },
});
