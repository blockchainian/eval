import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { ActivityIndicator, FlatList, Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconButton, MusicButton, RequestError, showMusicMenu } from '@/components/ui/music-controls';
import { EventRow, FollowButton, SaveButton, useCatalogToggle, VerifiedBadge } from '@/features/discovery/catalog-actions';
import { searchCatalog } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { SearchFilterKey, SearchResponse, SearchResultItem } from '@/types/music';

function SearchResultRow({ result, openArtist }: { result: SearchResultItem; openArtist: (slug: string) => void }) {
  const { pending, toggle } = useCatalogToggle('saved', result.id);
  const toggleSave = () => toggle(!result.isSaved);

  return (
    <View style={styles.resultRow}>
      <Image source={IMAGE_ASSETS[result.imageKey]} style={[styles.cover, result.type === 'profile' && styles.avatar]} />
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{result.title}</Text>
        <Text style={styles.subtitle}>{result.subtitle}</Text>
      </View>
      {result.hasOverflowMenu && (
        <IconButton icon="ellipsis" color={colors.textSecondary} label={`More options for ${result.title}`} onPress={() =>
          showMusicMenu(result.title, [
            { label: result.isSaved ? 'Remove from Library' : 'Save to Library', run: toggleSave },
            { label: 'Go to Artist', run: () => openArtist(result.artistSlug) },
          ])
        } />
      )}
      <SaveButton title={result.title} saved={result.isSaved} pending={pending} onPress={toggleSave} />
    </View>
  );
}

function SearchHighlights({ response, openArtist }: { response: SearchResponse; openArtist: (slug: string) => void }) {
  const { topArtist, upcomingEvent, featuring } = response;
  return (
    <>
      {topArtist && (
        <View style={styles.resultRow}>
          <MusicButton style={styles.artistRow} accessibilityLabel={`Open ${topArtist.name} artist profile`} onPress={() => openArtist(topArtist.slug)}>
            <Image source={IMAGE_ASSETS[topArtist.imageKey]} style={[styles.cover, styles.avatar]} />
            <View style={styles.rowCopy}>
              <View style={styles.artistName}>
                <Text style={styles.rowTitle}>{topArtist.name}</Text>
                {topArtist.verified && <VerifiedBadge />}
              </View>
              <Text style={styles.subtitle}>{topArtist.subtitle}</Text>
            </View>
          </MusicButton>
          <FollowButton slug={topArtist.slug} following={topArtist.isFollowing} />
        </View>
      )}
      {upcomingEvent && <EventRow event={upcomingEvent} />}
      {featuring && (
        <View style={styles.featuring}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>{featuring.heading}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.featuredCards}>
            {featuring.items.map((playlist) => (
              <View key={playlist.id} style={styles.featuredCard}>
                <Image source={IMAGE_ASSETS[playlist.imageKey]} style={styles.featuredCover} />
                <Text style={styles.playlistTitle} numberOfLines={2}>{playlist.title}</Text>
              </View>
            ))}
          </ScrollView>
        </View>
      )}
    </>
  );
}

export default function SearchResults({ initialQuery, cancel, openArtist }: {
  initialQuery: string;
  cancel: () => void;
  openArtist: (slug: string) => void;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<SearchFilterKey>('all');
  const catalogQuery = query.trim();
  const search = useQuery({
    queryKey: ['search', catalogQuery, filter],
    queryFn: () => searchCatalog(catalogQuery, filter),
    placeholderData: keepPreviousData,
  });
  const response = search.isPlaceholderData ? undefined : search.data;
  const hasResults = response && (response.topArtist || response.upcomingEvent || response.featuring || response.results.length > 0);

  function clearSearch() {
    setQuery('');
    setFilter('all');
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.inputRow}>
          <View style={styles.inputBox}>
            <View pointerEvents="none" style={styles.inputSurface} />
            <TextInput
              accessibilityLabel="Search music"
              style={styles.input}
              value={query}
              onChangeText={setQuery}
              autoFocus={!initialQuery.trim()}
              autoCorrect={false}
              autoCapitalize="none"
              placeholder="Search"
              placeholderTextColor={colors.textSecondary}
              returnKeyType="search"
            />
            {!!query && <IconButton icon="xmark" label="Clear search" color={colors.textSecondary} size={18} onPress={clearSearch} />}
          </View>
          <MusicButton style={styles.cancel} onPress={() => { Keyboard.dismiss(); cancel(); }}>
            <Text style={styles.cancelLabel}>Cancel</Text>
          </MusicButton>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.filters}>
          {search.data?.filters.map((option) => (
            <MusicButton
              key={option.key}
              accessibilityState={{ selected: filter === option.key }}
              style={[styles.filter, filter === option.key && styles.filterSelected]}
              onPress={() => setFilter(filter === option.key ? 'all' : option.key)}
            >
              <Text style={[styles.filterLabel, filter === option.key && styles.filterLabelSelected]}>{option.label}</Text>
            </MusicButton>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={response?.results ?? []}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        keyExtractor={(result) => result.id}
        ListHeaderComponent={response && <SearchHighlights response={response} openArtist={openArtist} />}
        ListEmptyComponent={
          search.isError ? <RequestError message="Unable to load search results." retry={() => void search.refetch()} />
            : !response ? <ActivityIndicator color={colors.accent} style={styles.status} />
              : !hasResults ? <Text style={styles.status}>{catalogQuery ? 'No results found.' : 'Search for something to listen to.'}</Text> : undefined
        }
        renderItem={({ item }) => <SearchResultRow result={item} openArtist={openArtist} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#221f22' },
  header: { paddingTop: 4, gap: 9, paddingBottom: 4 },
  inputRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 12 },
  inputBox: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  inputSurface: {
    position: 'absolute', left: 0, right: 0, top: 5, bottom: 5,
    backgroundColor: '#363337', borderRadius: 9, borderCurve: 'continuous',
  },
  input: { flex: 1, color: '#fff', fontSize: 16, paddingLeft: 11, minHeight: 44 },
  cancel: { minHeight: 44, justifyContent: 'center' },
  cancelLabel: { color: '#fff', fontSize: 13 },
  filters: { paddingHorizontal: 16, gap: 8, alignItems: 'center', minHeight: 44 },
  filter: { backgroundColor: '#403d41', borderRadius: 17, borderCurve: 'continuous', minHeight: 34, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 7 },
  filterSelected: { backgroundColor: colors.accent },
  filterLabel: { color: '#fff', fontSize: 13 },
  filterLabelSelected: { color: '#121212', fontWeight: '700' },
  list: { backgroundColor: colors.background },
  listContent: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 105 },
  resultRow: { flexDirection: 'row', alignItems: 'center', minHeight: 64, gap: 4 },
  artistRow: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  artistName: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5 },
  rowCopy: { flex: 1, gap: 3, paddingLeft: 8, paddingVertical: 5 },
  rowTitle: { color: '#fff', fontSize: 16 },
  subtitle: { color: colors.textSecondary, fontSize: 13 },
  cover: { width: 48, height: 48, borderRadius: 5, borderCurve: 'continuous' },
  avatar: { borderRadius: 24 },
  featuring: { paddingTop: 12, paddingBottom: 12, gap: 13 },
  sectionTitle: { color: '#fff', fontSize: 20, fontWeight: '800', letterSpacing: -0.35 },
  featuredCards: { gap: 16 },
  featuredCard: { width: 113, gap: 8 },
  featuredCover: { width: '100%', aspectRatio: 1, borderRadius: 6, borderCurve: 'continuous' },
  playlistTitle: { color: '#fff', fontSize: 13, fontWeight: '700' },
  status: { color: colors.textSecondary, padding: 24, textAlign: 'center' },
});
