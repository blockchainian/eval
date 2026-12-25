import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/button';
import { EventRow, FollowButton, SaveButton, styles as row } from '@/components/library';
import { TrackMenu } from '@/components/track-menu';
import { searchCatalog } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { SearchFilterKey, SearchResponse, SearchResultItem } from '@/types/music';

function openArtist(slug: string) {
  router.push({ pathname: '/search/artist/[slug]', params: { slug } });
}

function Highlights({ topArtist, upcomingEvent, featuring }: SearchResponse) {
  return (
    <>
      {topArtist && (
        <View style={[row.row, { paddingRight: 16 }]}>
          <Button style={styles.artist} onPress={() => openArtist(topArtist.slug)}>
            <Image source={IMAGE_ASSETS[topArtist.imageKey]} style={styles.avatar} />
            <View style={row.details}>
              <View style={styles.artistName}>
                <Text style={row.title}>{topArtist.name}</Text>
                {topArtist.verified && (
                  <SymbolView name="checkmark.seal.fill" size={12} tintColor={colors.verifiedBlue} />
                )}
              </View>
              <Text style={row.subtitle}>{topArtist.subtitle}</Text>
            </View>
          </Button>
          <FollowButton artist={topArtist} />
        </View>
      )}

      {upcomingEvent && <EventRow event={upcomingEvent} />}

      {featuring && (
        <View style={styles.featured}>
          <Text accessibilityRole="header" style={styles.heading}>{featuring.heading}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.playlists}>
            {featuring.items.map((playlist) => (
              <View key={playlist.id} style={styles.playlist}>
                <Image source={IMAGE_ASSETS[playlist.imageKey]} style={styles.artwork} />
                <Text numberOfLines={2} style={styles.playlistTitle}>{playlist.title}</Text>
              </View>
            ))}
          </ScrollView>
        </View>
      )}
    </>
  );
}

function CatalogRow({ result }: { result: SearchResultItem }) {
  return (
    <View style={row.row}>
      <Image source={IMAGE_ASSETS[result.imageKey]} style={styles.cover} />
      <View style={row.details}>
        <Text style={row.title}>{result.title}</Text>
        <Text style={row.subtitle}>{result.subtitle}</Text>
      </View>

      {result.hasOverflowMenu && (
        <TrackMenu track={result} openArtist={() => openArtist(result.artistSlug)} />
      )}
      <SaveButton id={result.id} label={result.title} isSaved={result.isSaved} />
    </View>
  );
}

export default function SearchResultsScreen() {
  const { q = '' } = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(q);
  const [filter, setFilter] = useState<SearchFilterKey>('all');
  const term = query.trim();
  const search = useQuery({
    queryKey: ['catalog', 'search', term, filter],
    queryFn: () => searchCatalog(term, filter),
    placeholderData: keepPreviousData,
    retry: false,
  });
  const response = search.isPlaceholderData ? undefined : search.data;

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <View style={styles.searchBar}>
          <View style={styles.field}>
            <TextInput
              accessibilityLabel="Search"
              autoFocus={!q.trim()}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              style={styles.input}
              value={query}
              onChangeText={setQuery}
            />
            {query.length > 0 && (
              <Button accessibilityLabel="Clear search" onPress={() => setQuery('')} style={styles.clear}>
                <SymbolView name="xmark" size={16} tintColor={colors.textSecondary} />
              </Button>
            )}
          </View>
          <Button onPress={() => router.dismissTo('/search')}>
            <Text style={styles.label}>Cancel</Text>
          </Button>
        </View>

        <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}>
          {search.data?.filters.map(({ key, label }) => {
            const selected = key === filter;
            return (
              <Button key={key} accessibilityState={{ selected }}
                style={[styles.chip, selected && styles.active]}
                onPress={() => setFilter(selected ? 'all' : key)}>
                <Text style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
              </Button>
            );
          })}
        </ScrollView>
      </SafeAreaView>

      <FlatList
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.results}
        data={response?.results}
        renderItem={({ item }) => <CatalogRow result={item} />}
        ListHeaderComponent={response ? <Highlights {...response} /> : undefined}
        ListEmptyComponent={
          search.isError ? (
            <View style={styles.message}>
              <Text style={row.subtitle}>Unable to load search results.</Text>
              <Button onPress={() => void search.refetch()}><Text style={row.title}>Retry</Text></Button>
            </View>
          ) : !response ? (
            <ActivityIndicator style={styles.message} />
          ) : !response.topArtist && !response.featuring && !response.upcomingEvent ? (
            <Text style={[row.subtitle, styles.message]}>{term ? 'No results' : 'Search for music'}</Text>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { backgroundColor: '#211e21', paddingVertical: 8, gap: 16 },
  searchBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 14 },
  field: {
    flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 32, paddingLeft: 11,
    backgroundColor: '#373438', borderRadius: 8, borderCurve: 'continuous',
  },
  input: { flex: 1, color: 'white', fontSize: 16, minHeight: 32 },
  clear: { width: 35, height: 32, alignItems: 'center', justifyContent: 'center' },
  label: { color: 'white', fontSize: 13, lineHeight: 28, letterSpacing: -0.17 },
  filters: { gap: 8, paddingHorizontal: 16, minHeight: 32 },
  chip: { backgroundColor: '#403e41', paddingHorizontal: 16, borderRadius: 20, justifyContent: 'center' },
  active: { backgroundColor: colors.accent },
  selectedLabel: { color: 'black' },
  results: { paddingTop: 8, paddingBottom: 116 },
  message: { alignSelf: 'center', alignItems: 'center', marginTop: 40, gap: 24 },
  artist: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 48, height: 48, borderRadius: 24 },
  artistName: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  featured: { paddingVertical: 12, gap: 12 },
  heading: { marginLeft: 16, color: 'white', fontWeight: '700', fontSize: 20, lineHeight: 24, letterSpacing: -0.8 },
  playlists: { paddingHorizontal: 16, gap: 16 },
  playlist: { width: 113, gap: 8 },
  artwork: { width: 113, height: 113 },
  playlistTitle: { fontSize: 13, fontWeight: '700', lineHeight: 18, color: 'white', letterSpacing: -0.35 },
  cover: { width: 48, height: 48, borderRadius: 2 },
});
