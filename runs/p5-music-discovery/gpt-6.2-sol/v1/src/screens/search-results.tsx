import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ActionSheetIOS, ActivityIndicator, FlatList, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EventRow } from '@/components/ui/event-row';
import { useDiscoveryHome, useFollowArtist, useSaveItem, useSearchResults } from '@/hooks/use-music';
import { useTabClearance } from '@/hooks/use-tab-clearance';
import { colors } from '@/theme';
import type { SearchFilterKey, SearchResultItem } from '@/types/music';
import { FeaturingCarousel } from './search-results/featuring-carousel';
import { SearchResultRow, TopArtistRow } from './search-results/result-rows';
import { SearchHeader } from './search-results/search-header';

export default function SearchResultsScreen() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const initialQuery = typeof q === 'string' ? q : '';

  return <SearchResults key={initialQuery} initialQuery={initialQuery} />;
}

function SearchResults({ initialQuery }: { initialQuery: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState<SearchFilterKey>('all');
  const tabClearance = useTabClearance();
  const discovery = useDiscoveryHome();
  const search = useSearchResults(query, activeFilter);
  const followArtist = useFollowArtist();
  const saveItem = useSaveItem();
  const response = search.isPlaceholderData ? undefined : search.data;
  const topArtist = response?.topArtist;
  const upcomingEvent = response?.upcomingEvent;
  const featuring = response?.featuring;

  function openArtist(slug: string) {
    Keyboard.dismiss();
    router.push({ pathname: '/search/artist/[slug]', params: { slug } });
  }

  function openResultMenu(result: SearchResultItem) {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: [result.isSaved ? 'Remove from Library' : 'Save to Library', 'Go to Artist', 'Cancel'],
        cancelButtonIndex: 2,
        userInterfaceStyle: 'dark',
      },
      (index) => {
        if (index === 0 && !saveItem.isPending) {
          saveItem.mutate(result.id);
        }
        if (index === 1) {
          openArtist(result.artistSlug);
        }
      },
    );
  }

  let emptyContent = null;
  if (search.isPending || search.isPlaceholderData) {
    emptyContent = <ActivityIndicator accessibilityLabel="Loading search results" color={colors.textPrimary} />;
  } else if (search.isError) {
    emptyContent = (
      <>
        <Text accessibilityRole="alert" style={styles.message}>Unable to load search results.</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Try again"
          onPress={() => { void search.refetch(); }}
          style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
        >
          <Text style={styles.retryLabel}>Try again</Text>
        </Pressable>
      </>
    );
  } else if (!topArtist && !upcomingEvent && !featuring) {
    emptyContent = (
      <Text style={styles.message}>{query.trim() ? 'No results found.' : 'Search for something to get started.'}</Text>
    );
  }

  return (
    <View style={styles.screen}>
      <SearchHeader
        query={query}
        placeholder={discovery.data?.searchPlaceholder}
        autoFocus={!initialQuery.trim()}
        activeFilter={activeFilter}
        filters={search.data?.filters ?? []}
        onQueryChange={setQuery}
        onFilterChange={setActiveFilter}
        onCancel={() => {
          Keyboard.dismiss();
          router.dismissTo('/search');
        }}
      />

      <SafeAreaView edges={['left', 'right']} style={styles.results}>
        <FlatList
          data={response?.results ?? []}
          keyExtractor={(result) => result.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingBottom: tabClearance }}
          ListHeaderComponent={(
            <>
              {topArtist && (
                <View style={styles.rowInset}>
                  <TopArtistRow
                    artist={topArtist}
                    onOpenArtist={() => openArtist(topArtist.slug)}
                    onToggleFollow={() => followArtist.mutate(topArtist.slug)}
                    followPending={followArtist.isPending}
                  />
                </View>
              )}

              {upcomingEvent && (
                <View style={styles.rowInset}>
                  <EventRow
                    event={upcomingEvent}
                    onToggleSave={() => saveItem.mutate(upcomingEvent.id)}
                    disabled={saveItem.isPending}
                  />
                </View>
              )}

              {featuring && <FeaturingCarousel featuring={featuring} />}
            </>
          )}
          ListEmptyComponent={emptyContent ? <View style={styles.messageContainer}>{emptyContent}</View> : undefined}
          renderItem={({ item: result }) => (
            <View style={styles.rowInset}>
              <SearchResultRow
                result={result}
                onToggleSave={() => saveItem.mutate(result.id)}
                onOpenMenu={() => openResultMenu(result)}
                savePending={saveItem.isPending}
              />
            </View>
          )}
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  results: {
    flex: 1,
  },
  rowInset: {
    paddingLeft: 16,
    paddingRight: 8,
  },
  messageContainer: {
    paddingHorizontal: 24,
    paddingTop: 32,
    alignItems: 'center',
  },
  message: {
    color: colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
  },
  retry: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
  },
  retryLabel: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.72,
  },
});
