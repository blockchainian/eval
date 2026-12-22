import { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CatalogCover, CatalogRow, EventRow, SaveButton, showLibraryMenu } from '@/components/music/catalog-row';
import { LoadFeedback } from '@/components/music/load-feedback';
import { FollowButton, IconButton, selectWithHaptics } from '@/components/music/music-controls';
import { useCatalogMutations } from '@/lib/api/catalog-mutations';
import { searchCatalog } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { SearchFilterKey } from '@/types/music';

function openArtist(slug: string) {
  router.push({ pathname: '/search/artist/[slug]', params: { slug } });
}

export default function SearchResultsScreen() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const initialQuery = typeof q === 'string' ? q : '';
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<SearchFilterKey>('all');
  const { top, bottom } = useSafeAreaInsets();
  const { follow, save } = useCatalogMutations();
  const search = useQuery({
    queryKey: ['search', query, filter],
    queryFn: () => searchCatalog(query, filter),
    placeholderData: keepPreviousData,
  });
  const results = search.isPlaceholderData ? undefined : search.data;
  const artist = results?.topArtist;
  const event = results?.upcomingEvent;
  const featuring = results?.featuring;

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: top }]}>
        <View style={styles.inputRow}>
          <View style={styles.searchField}>
            <SymbolView name="magnifyingglass" tintColor="#fff" size={16} />
            <TextInput accessibilityLabel="Search catalog" placeholder="Search" placeholderTextColor={colors.textSecondary}
              style={styles.input} value={query} onChangeText={setQuery} autoFocus={!initialQuery.trim()}
              autoCorrect={false} autoCapitalize="none" returnKeyType="search" />
            {!!query && <IconButton icon="xmark" label="Clear search" size={14}
              style={styles.clear} hitSlop={6} onPress={() => setQuery('')} />}
          </View>
          <Pressable accessibilityRole="button" style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
            onPress={() => router.dismissTo('/search')}>
            <Text style={styles.cancelLabel}>Cancel</Text>
          </Pressable>
        </View>

        {!!search.data?.filters.length && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.filters}>
            {search.data.filters.map(({ key, label }) => (
              <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: key === filter }}
                onPress={() => selectWithHaptics(() => setFilter((active) => active === key ? 'all' : key))}
                style={({ pressed }) => [styles.filterTarget, pressed && styles.pressed]}>
                <View style={[styles.filter, key === filter && styles.activeFilter]}>
                  <Text style={[styles.filterLabel, key === filter && styles.activeFilterLabel]}>{label}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>

      <FlatList data={results?.results ?? []} keyExtractor={(result) => result.id}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.results, { paddingBottom: bottom + 58 }]}
        ListHeaderComponent={
          <>
            {artist && <CatalogRow title={artist.name} verified={artist.verified}
              subtitle={<Text style={styles.artistSubtitle}>{artist.subtitle}</Text>}
              artwork={<CatalogCover circular imageKey={artist.imageKey} />}
              accessibilityLabel={artist.verified ? artist.name + ', verified artist' : artist.name}
              onPress={() => openArtist(artist.slug)}
              actions={<FollowButton following={artist.isFollowing} disabled={follow.isPending}
                onPress={() => follow.mutate({ slug: artist.slug, following: !artist.isFollowing })} />} />}

            {event && <EventRow event={event} disabled={save.isPending}
              onSave={() => save.mutate({ id: event.id, saved: !event.isSaved })} />}

            {featuring && <View style={styles.featuring}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>{featuring.heading}</Text>
              <FlatList horizontal data={featuring.items} keyExtractor={(playlist) => playlist.id}
                showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.playlists}
                renderItem={({ item: playlist }) => (
                  <View style={styles.playlist}>
                    <Image source={IMAGE_ASSETS[playlist.imageKey]} style={styles.playlistCover} />
                    <Text numberOfLines={2} style={styles.playlistTitle}>{playlist.title}</Text>
                  </View>
                )} />
            </View>}
          </>
        }
        ListEmptyComponent={
          search.isError ? <LoadFeedback message="Unable to load search results." retry={() => void search.refetch()} />
            : !results ? <LoadFeedback />
              : !artist && !event && !featuring
                ? <LoadFeedback message={query.trim() ? 'No results' : 'Search for music, artists, and more.'} />
                : undefined
        }
        renderItem={({ item: result }) => {
          const saveResult = () => save.mutate({ id: result.id, saved: !result.isSaved });
          return <CatalogRow title={result.title} subtitle={result.subtitle}
            artwork={<CatalogCover imageKey={result.imageKey} />}
            actions={
              <>
                {result.hasOverflowMenu && <IconButton icon="ellipsis" label={result.title + ' options'}
                  disabled={save.isPending}
                  onPress={() => showLibraryMenu(result.isSaved, saveResult, () => openArtist(result.artistSlug))} />}
                <SaveButton title={result.title} saved={result.isSaved} disabled={save.isPending} onPress={saveResult} />
              </>
            } />;
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { backgroundColor: '#211E21', paddingBottom: 4 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 46 },
  searchField: {
    flex: 1, minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 8,
    borderRadius: 8, borderCurve: 'continuous', backgroundColor: '#373438', paddingLeft: 8,
  },
  input: { flex: 1, minHeight: 32, paddingVertical: 5, color: '#fff', fontSize: 16 },
  clear: { minHeight: 32, minWidth: 36, marginRight: 2 },
  cancel: { minHeight: 44, justifyContent: 'center' },
  cancelLabel: { color: '#fff', fontSize: 15, fontWeight: '600' },
  filters: { paddingHorizontal: 16, gap: 8 },
  filterTarget: { minHeight: 44, justifyContent: 'center' },
  filter: { minHeight: 32, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 16, borderCurve: 'continuous', backgroundColor: '#403E41' },
  activeFilter: { backgroundColor: '#fff' },
  filterLabel: { color: '#fff', fontSize: 13 },
  activeFilterLabel: { color: '#141115', fontWeight: '700' },
  results: { paddingHorizontal: 16, paddingTop: 4 },
  artistSubtitle: { color: colors.textSecondary, fontSize: 13 },
  featuring: { marginVertical: 13, gap: 12, marginHorizontal: -16 },
  sectionTitle: { color: '#fff', fontSize: 20, fontWeight: '700', marginHorizontal: 16 },
  playlists: { paddingHorizontal: 16, gap: 14 },
  playlist: { width: 114, gap: 6 },
  playlistCover: { width: 114, height: 114 },
  playlistTitle: { color: '#fff', fontSize: 13 },
  pressed: { opacity: 0.65 },
});
