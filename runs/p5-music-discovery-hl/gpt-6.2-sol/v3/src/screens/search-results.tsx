import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FlatList, Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CatalogActions } from '@/components/catalog/catalog-actions';
import { EventRow } from '@/components/catalog/event-row';
import { FollowButton } from '@/components/catalog/follow-button';
import { IconButton } from '@/components/ui/icon-button';
import { LoadStatus } from '@/components/ui/load-status';
import { TouchButton } from '@/components/ui/touch-button';
import { searchCatalog } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { FeaturingSection, SearchFilterKey, SearchResultItem, TopArtistSummary } from '@/types/music';

interface SearchResultsProps {
  initialQuery: string;
  openArtist: (slug: string) => void;
  cancelSearch: () => void;
}

export function SearchResults({ initialQuery, openArtist, cancelSearch }: SearchResultsProps) {
  const [input, setInput] = useState(initialQuery);
  const [filter, setFilter] = useState<SearchFilterKey>('all');
  const query = input.trim();
  const search = useQuery({
    queryKey: ['search', query, filter],
    queryFn: () => searchCatalog(query, filter),
    placeholderData: keepPreviousData,
  });
  const results = search.isPlaceholderData ? undefined : search.data;
  const hasResults = results && (
    results.topArtist || results.upcomingEvent || results.featuring || results.results.length > 0
  );

  function navigateToArtist(slug: string) {
    Keyboard.dismiss();
    openArtist(slug);
  }

  function changeQuery(text: string) {
    setInput(text);
    if (!text.trim()) {
      setFilter('all');
    }
  }

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.searchHeader}>
        <View style={styles.searchRow}>
          <View style={styles.field}>
            <View pointerEvents="none" style={styles.fieldSurface} />
            <TextInput
              accessibilityLabel="Search"
              value={input}
              onChangeText={changeQuery}
              autoFocus={!initialQuery.trim()}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              style={styles.input}
            />
            {input.length > 0 && (
              <IconButton
                name="xmark" label="Clear search" color={colors.textSecondary}
                size={18} onPress={() => changeQuery('')} style={styles.clearButton}
              />
            )}
          </View>
          <TouchButton
            onPress={() => {
              Keyboard.dismiss();
              cancelSearch();
            }}
            style={styles.cancelButton}
          >
            <Text style={styles.cancelLabel}>Cancel</Text>
          </TouchButton>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.filters}
        >
          {search.data?.filters.map((option) => {
            const selected = option.key === filter;

            return (
              <TouchButton
                key={option.key}
                accessibilityLabel={option.label}
                accessibilityState={{ selected }}
                onPress={() => setFilter(selected ? 'all' : option.key)}
                style={styles.filterButton}
              >
                <Text style={[styles.filterLabel, selected && styles.selectedFilter]}>{option.label}</Text>
              </TouchButton>
            );
          })}
        </ScrollView>
      </SafeAreaView>

      <FlatList
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        data={results?.results}
        keyExtractor={(entry) => entry.id}
        ListHeaderComponent={hasResults ? (
          <>
            {results.topArtist && <TopArtistRow artist={results.topArtist} openArtist={navigateToArtist} />}
            {results.upcomingEvent && <EventRow event={results.upcomingEvent} />}
            {results.featuring && <FeaturingShelf section={results.featuring} />}
          </>
        ) : undefined}
        ListEmptyComponent={hasResults ? undefined : (
          search.isError ? (
            <LoadStatus message="Unable to load search results." retry={() => void search.refetch()} />
          ) : results ? (
            <LoadStatus message={query ? 'No results found.' : 'Search for songs, artists, and more.'} />
          ) : <LoadStatus />
        )}
        renderItem={({ item: entry }) => <SearchResultRow entry={entry} openArtist={navigateToArtist} />}
      />
    </View>
  );
}

function TopArtistRow({ artist, openArtist }: { artist: TopArtistSummary; openArtist: (slug: string) => void }) {
  return (
    <View style={styles.row}>
      <TouchButton
        accessibilityLabel={artist.name}
        onPress={() => openArtist(artist.slug)}
        style={styles.artistLink}
      >
        <Image source={IMAGE_ASSETS[artist.imageKey]} style={[styles.cover, styles.avatar]} />
        <View style={styles.rowCopy}>
          <View style={styles.artistName}>
            <Text style={styles.rowTitle}>{artist.name}</Text>
            {artist.verified && <SymbolView name="checkmark.seal.fill" size={12} tintColor="#1686F5" />}
          </View>
          <Text style={styles.rowSubtitle}>{artist.subtitle}</Text>
        </View>
      </TouchButton>
      <FollowButton slug={artist.slug} isFollowing={artist.isFollowing} />
    </View>
  );
}

function FeaturingShelf({ section }: { section: FeaturingSection }) {
  return (
    <View style={styles.featuring}>
      <Text accessibilityRole="header" style={styles.featuringTitle}>{section.heading}</Text>
      <ScrollView
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.featuringCards}
      >
        {section.items.map((playlist) => (
          <View key={playlist.id} style={styles.playlist}>
            <Image source={IMAGE_ASSETS[playlist.imageKey]} style={styles.playlistCover} />
            <Text numberOfLines={2} style={styles.playlistTitle}>{playlist.title}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function SearchResultRow({ entry, openArtist }: { entry: SearchResultItem; openArtist: (slug: string) => void }) {
  return (
    <View style={styles.row}>
      <Image
        source={IMAGE_ASSETS[entry.imageKey]}
        style={[styles.cover, entry.type === 'playlist' && styles.playlistThumbnail, entry.type === 'profile' && styles.avatar]}
      />
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{entry.title}</Text>
        <Text style={styles.rowSubtitle}>{entry.subtitle}</Text>
      </View>
      <CatalogActions
        id={entry.id}
        title={entry.title}
        isSaved={entry.isSaved}
        showSave
        showMenu={entry.hasOverflowMenu}
        openArtist={() => openArtist(entry.artistSlug)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  searchHeader: { backgroundColor: '#211E21', paddingTop: 2 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: 16 },
  field: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  fieldSurface: {
    position: 'absolute', top: 6, bottom: 6, left: 0, right: 0,
    backgroundColor: '#373438', borderRadius: 8, borderCurve: 'continuous',
  },
  input: { flex: 1, minHeight: 44, paddingHorizontal: 11, fontSize: 16, color: colors.textPrimary },
  clearButton: { minWidth: 35 },
  cancelButton: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end' },
  cancelLabel: { color: colors.textPrimary, fontSize: 13 },
  filters: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 2, gap: 8, minHeight: 50 },
  filterButton: { minHeight: 44, justifyContent: 'center' },
  filterLabel: {
    color: colors.textPrimary, fontSize: 13, paddingHorizontal: 16, paddingVertical: 8,
    backgroundColor: '#403E41', borderRadius: 999, borderCurve: 'continuous', overflow: 'hidden',
  },
  selectedFilter: { color: '#111', backgroundColor: colors.accent },
  list: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 104 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingVertical: 8 },
  artistLink: { flex: 1, flexDirection: 'row', alignItems: 'center', marginRight: 8 },
  artistName: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cover: { width: 48, height: 48 },
  avatar: { borderRadius: 24 },
  playlistThumbnail: { borderRadius: 4, borderCurve: 'continuous' },
  rowCopy: { flex: 1, marginLeft: 12, gap: 3 },
  rowTitle: { color: colors.textPrimary, fontSize: 16 },
  rowSubtitle: { color: colors.textSecondary, fontSize: 13 },
  featuring: { paddingTop: 12, paddingBottom: 12, gap: 12, marginRight: -16 },
  featuringTitle: { color: colors.textPrimary, fontSize: 20, fontWeight: '700', letterSpacing: -0.35 },
  featuringCards: { gap: 16, paddingRight: 6 },
  playlist: { width: 113, gap: 8 },
  playlistCover: { width: 113, height: 113 },
  playlistTitle: { minHeight: 36, color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
});
