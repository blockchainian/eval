import { useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { FollowButton, MusicButton, OverflowButton, SaveButton } from '@/components/music-controls';
import { fetchDiscover, searchCatalog } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { SearchFilterKey, SearchResponse, SearchResultItem } from '@/types/music';

export default function SearchResultsScreen() {
  const { q = '' } = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(q);
  const [filter, setFilter] = useState<SearchFilterKey>('all');
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const insets = useSafeAreaInsets();
  const searchTerm = query.trim();

  const discover = useQuery({ queryKey: ['discover'], queryFn: fetchDiscover });
  const search = useQuery({
    queryKey: ['search', searchTerm, filter],
    queryFn: () => searchCatalog(searchTerm, filter),
    placeholderData: keepPreviousData,
    retry: false,
  });
  const results = search.isPlaceholderData ? undefined : search.data;

  function clearQuery() {
    setQuery('');
    setFilter('all');
    input.current?.focus();
  }

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.header} edges={['top']}>
        <View style={styles.searchBar}>
          <View style={styles.inputGroup}>
            <TextInput
              ref={input}
              accessibilityLabel="Search"
              autoFocus={!q}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              style={styles.input}
              placeholder={discover.data?.searchPlaceholder}
              placeholderTextColor={colors.textSecondary}
              value={query}
              onChangeText={setQuery}
            />
          </View>
          {query.length > 0 && (
            <MusicButton accessibilityLabel="Clear search" style={styles.clear} onPress={clearQuery}>
              <SymbolView name="xmark" size={18} tintColor={colors.textSecondary} />
            </MusicButton>
          )}

          <MusicButton onPress={() => router.dismissTo('/search')} accessibilityLabel="Cancel">
            <Text style={styles.cancel}>Cancel</Text>
          </MusicButton>
        </View>

        <ScrollView
          horizontal
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
        >
          {search.data?.filters.map(({ key, label }) => {
            const isActive = key === filter;
            return (
              <MusicButton
                key={key}
                accessibilityLabel={label}
                accessibilityState={{ selected: isActive }}
                style={[styles.filter, isActive && styles.activeFilter]}
                onPress={() => setFilter(isActive ? 'all' : key)}
              >
                <Text style={[styles.filterLabel, isActive && styles.activeLabel]}>{label}</Text>
              </MusicButton>
            );
          })}
        </ScrollView>
      </SafeAreaView>

      <FlatList
        key={filter}
        data={results?.results}
        keyExtractor={(entry) => entry.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ paddingTop: 8, paddingBottom: insets.bottom + 64 }}
        ListHeaderComponent={results && <SearchHighlights results={results} />}
        renderItem={({ item }) => <CatalogRow entry={item} />}
        ListEmptyComponent={
          search.isError ? (
            <MusicButton style={styles.message} onPress={() => search.refetch()}>
              <Text style={styles.title}>Unable to load search results.</Text>
              <Text style={styles.subtitle}>Retry</Text>
            </MusicButton>
          ) : !results ? (
            <ActivityIndicator style={styles.message} color={colors.textSecondary} />
          ) : !results.topArtist && !results.upcomingEvent && !results.featuring ? (
            <Text style={[styles.title, styles.message]}>
              {searchTerm ? 'No results' : discover.data?.searchPlaceholder}
            </Text>
          ) : undefined
        }
      />
    </View>
  );
}

function SearchHighlights({ results }: { results: SearchResponse }) {
  const { topArtist, upcomingEvent, featuring } = results;
  return (
    <>
      {topArtist && (
        <View style={[styles.row, styles.artistRow]}>
          <MusicButton
            style={styles.artist}
            accessibilityLabel={topArtist.name}
            onPress={() => router.push({
              pathname: '/search/artist/[slug]',
              params: { slug: topArtist.slug },
            })}
          >
            <Image source={IMAGE_ASSETS[topArtist.imageKey]} style={styles.avatar} />
            <View style={styles.details}>
              <View style={styles.artistName}>
                <Text style={styles.title}>{topArtist.name}</Text>
                {topArtist.verified && (
                  <SymbolView name="checkmark.seal.fill" tintColor={colors.verifiedBlue} size={13} />
                )}
              </View>
              <Text style={styles.subtitle}>{topArtist.subtitle}</Text>
            </View>
          </MusicButton>
          <FollowButton artist={topArtist} />
        </View>
      )}

      {upcomingEvent && (
        <View style={styles.row}>
          <View style={styles.date}>
            <Text style={styles.month}>{upcomingEvent.monthShort}</Text>
            <Text style={styles.day}>{upcomingEvent.dayOfMonth}</Text>
          </View>
          <View style={styles.details}>
            <Text style={styles.title}>{upcomingEvent.title}</Text>
            <Text style={styles.subtitle}>{upcomingEvent.subtitle}</Text>
          </View>
          <SaveButton entry={upcomingEvent} />
        </View>
      )}

      {featuring && (
        <View style={styles.featuring}>
          <Text accessibilityRole="header" style={styles.heading}>{featuring.heading}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.playlists}>
            {featuring.items.map((playlist) => (
              <View key={playlist.id} style={styles.playlist}>
                <Image source={IMAGE_ASSETS[playlist.imageKey]} style={styles.artwork} />
                <Text style={styles.playlistTitle} numberOfLines={2}>{playlist.title}</Text>
              </View>
            ))}
          </ScrollView>
        </View>
      )}
    </>
  );
}

function CatalogRow({ entry }: { entry: SearchResultItem }) {
  return (
    <View style={styles.row}>
      <Image source={IMAGE_ASSETS[entry.imageKey]} style={styles.cover} />
      <View style={styles.details}>
        <Text style={styles.title}>{entry.title}</Text>
        <Text style={styles.subtitle}>{entry.subtitle}</Text>
      </View>
      {entry.hasOverflowMenu && <OverflowButton entry={entry} />}
      <SaveButton entry={entry} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { backgroundColor: '#211E21' },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 2, minHeight: 46,
  },
  inputGroup: {
    flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#373438',
    borderRadius: 8, borderCurve: 'continuous', minHeight: 32,
  },
  input: { flex: 1, color: 'white', fontSize: 16, paddingLeft: 11, paddingRight: 35, paddingVertical: 4 },
  clear: { width: 44, marginLeft: -39, marginRight: -5, height: 44, alignItems: 'center', justifyContent: 'center' },
  cancel: { fontSize: 13, letterSpacing: -0.25, color: 'white', lineHeight: 28, minWidth: 40, marginLeft: 14 },
  filters: { paddingHorizontal: 16, gap: 8, paddingTop: 10, paddingBottom: 8, minHeight: 50 },
  filter: {
    backgroundColor: '#403E41', paddingHorizontal: 16.5, minHeight: 32,
    justifyContent: 'center', borderRadius: 20, borderCurve: 'continuous',
  },
  filterLabel: { fontSize: 13, letterSpacing: -0.25, color: 'white' },
  activeFilter: { backgroundColor: colors.accent },
  activeLabel: { color: 'black' },
  message: { textAlign: 'center', padding: 32, alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingLeft: 16, paddingRight: 3 },
  artistRow: { paddingRight: 16 },
  artist: { flexDirection: 'row', flex: 1, alignItems: 'center' },
  avatar: { width: 48, height: 48, borderRadius: 24 },
  artistName: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  date: {
    width: 48, minHeight: 48, backgroundColor: '#231F23', borderRadius: 4,
    borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center',
  },
  month: { color: 'white', fontSize: 10, fontWeight: '700' },
  day: { color: 'white', fontSize: 18, fontWeight: '700' },
  details: { marginLeft: 12, flex: 1, gap: 2 },
  title: { fontSize: 16, letterSpacing: -0.17, lineHeight: 20, color: 'white' },
  subtitle: { fontSize: 13, letterSpacing: -0.25, lineHeight: 18, color: colors.textSecondary },
  featuring: { paddingTop: 12, paddingBottom: 11, gap: 12 },
  heading: { color: 'white', fontSize: 20, letterSpacing: -0.5, lineHeight: 24, fontWeight: '700', marginLeft: 16 },
  playlists: { gap: 16, paddingHorizontal: 16 },
  playlist: { width: 113, gap: 8 },
  artwork: { width: 113, height: 113 },
  playlistTitle: { fontSize: 13, letterSpacing: -0.25, lineHeight: 18, fontWeight: '700', color: 'white' },
  cover: { width: 48, height: 48, borderRadius: 3, borderCurve: 'continuous' },
});
