import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusView } from '@/components/ui/status-view';
import { BrowseTileGrid } from '@/features/search-home/browse-tile-grid';
import { DiscoverCardRow } from '@/features/search-home/discover-card-row';
import { SearchEntryBar } from '@/features/search-home/search-entry-bar';
import { SearchHomeTopBar } from '@/features/search-home/search-home-top-bar';
import { useTabBarClearance } from '@/hooks/use-tab-bar-clearance';
import { fetchDiscover } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/query-keys';
import { colors, spacing, typography } from '@/theme';

function openResults(query?: string): void {
  if (query) {
    router.push({ pathname: '/search/results', params: { q: query } });
    return;
  }

  router.push('/search/results');
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

export function SearchHomeScreen() {
  const clearance = useTabBarClearance();
  const discover = useQuery({
    queryKey: queryKeys.discover,
    queryFn: fetchDiscover,
  });
  const data = discover.data;

  let body: ReactNode;
  if (data) {
    body = (
      <>
        <Section title="Start browsing">
          <BrowseTileGrid
            tiles={data.startBrowsing}
            variant="compact"
            onSelect={(tile) => openResults(tile.query)}
          />
        </Section>
        <Section title="Discover something new">
          <DiscoverCardRow
            cards={data.discoverSomethingNew}
            onSelect={(card) => openResults(card.query)}
          />
        </Section>
        <Section title="Browse all">
          <BrowseTileGrid
            tiles={data.browseAll}
            variant="tall"
            onSelect={(tile) => openResults(tile.query)}
          />
        </Section>
      </>
    );
  } else if (discover.isError) {
    body = (
      <StatusView
        kind="message"
        title="Couldn't load Search"
        message={discover.error.message}
        onRetry={() => void discover.refetch()}
      />
    );
  } else {
    body = <StatusView kind="loading" label="Loading search" />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        stickyHeaderIndices={[1]}
        contentContainerStyle={{ paddingBottom: clearance }}
        showsVerticalScrollIndicator={false}
      >
        <SearchHomeTopBar viewer={data?.viewer} />
        <View style={styles.stickyBar}>
          {data ? (
            <SearchEntryBar
              placeholder={data.searchPlaceholder}
              onPress={() => openResults()}
            />
          ) : null}
        </View>
        <View style={styles.content}>{body}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  stickyBar: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  content: {
    paddingHorizontal: spacing.lg,
  },
  section: {
    marginTop: spacing.xl,
    gap: spacing.md,
  },
  sectionTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
});
