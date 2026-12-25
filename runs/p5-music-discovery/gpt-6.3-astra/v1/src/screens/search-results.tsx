import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import {
  ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { EventRow, FollowButton, SaveButton, SaveMenu } from '@/components/library-controls';
import { Action } from '@/components/ui/action';
import { searchCatalog } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { SearchFilterKey, SearchResponse, SearchResultItem } from '@/types/music';

function ResultHighlights({ response }: { response: SearchResponse }) {
  const { topArtist, upcomingEvent, featuring } = response;

  return (
    <>
      {topArtist && (
        <View style={styles.artistRow}>
          <Action
            label={topArtist.name}
            style={styles.artistLink}
            onPress={() => router.push({
              pathname: '/search/artist/[slug]',
              params: { slug: topArtist.slug },
            })}
          >
            <Image source={IMAGE_ASSETS[topArtist.imageKey]} style={styles.avatar} />
            <View style={styles.details}>
              <View style={styles.name}>
                <Text style={styles.artistName}>{topArtist.name}</Text>
                {topArtist.verified && (
                  <SymbolView name="checkmark.seal.fill" size={16} tintColor={colors.verifiedBlue} />
                )}
              </View>
              <Text style={styles.subtitle}>{topArtist.subtitle}</Text>
            </View>
          </Action>

          <FollowButton artist={topArtist} />
        </View>
      )}

      {upcomingEvent && (
        <View style={styles.event}>
          <EventRow event={upcomingEvent} />
        </View>
      )}

      {featuring && (
        <View style={styles.featuring}>
          <Text accessibilityRole="header" style={styles.heading}>{featuring.heading}</Text>
          <FlatList
            horizontal
            keyboardShouldPersistTaps="handled"
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carousel}
            data={featuring.items}
            renderItem={({ item: playlist }) => (
              <View style={styles.playlist}>
                <Image source={IMAGE_ASSETS[playlist.imageKey]} style={styles.square} />
                <Text style={styles.playlistTitle} numberOfLines={2}>{playlist.title}</Text>
              </View>
            )}
          />
        </View>
      )}
    </>
  );
}

function CatalogRow({ result }: { result: SearchResultItem }) {
  return (
    <View style={styles.result}>
      <Image source={IMAGE_ASSETS[result.imageKey]} style={styles.cover} />
      <View style={styles.details}>
        <Text style={styles.title} numberOfLines={1}>{result.title}</Text>
        <Text style={styles.subtitle} numberOfLines={1}>{result.subtitle}</Text>
      </View>

      {result.hasOverflowMenu && <SaveMenu entry={result} artistSlug={result.artistSlug} />}
      <SaveButton entry={result} />
    </View>
  );
}

export default function SearchResults({ initialQuery }: { initialQuery: string }) {
  const { bottom } = useSafeAreaInsets();
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<SearchFilterKey>('all');
  const term = query.trim();
  const catalog = useQuery({
    queryKey: ['search', term, filter],
    queryFn: () => searchCatalog(term, filter),
    placeholderData: keepPreviousData,
    retry: false,
  });
  const response = catalog.isPlaceholderData ? undefined : catalog.data;

  function emptyContent() {
    if (catalog.isError) {
      return (
        <Action label="Retry" style={styles.message} onPress={() => void catalog.refetch()}>
          <Text style={styles.title}>Unable to load search results.</Text>
          <Text style={styles.subtitle}>Retry</Text>
        </Action>
      );
    }
    if (!response) {
      return <ActivityIndicator style={styles.message} color={colors.accent} />;
    }
    if (response.topArtist || response.upcomingEvent || response.featuring) {
      return undefined;
    }
    return <Text style={[styles.message, styles.title]}>{term ? 'No results' : 'Search for music'}</Text>;
  }

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.panel}>
        <View style={styles.searchRow}>
          <View style={styles.field}>
            <View style={styles.fieldBackground} />
            <TextInput
              style={styles.input}
              accessibilityLabel="Search"
              placeholder="Search"
              placeholderTextColor={colors.textSecondary}
              value={query}
              onChangeText={setQuery}
              autoFocus={!initialQuery}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              keyboardAppearance="dark"
            />
            {query.length > 0 && (
              <Action label="Clear" onPress={() => setQuery('')} style={styles.clear}>
                <SymbolView name="xmark" size={16} weight="semibold" tintColor="white" />
              </Action>
            )}
          </View>

          <Action label="Cancel" onPress={() => router.dismissTo('/search')} style={styles.cancel}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Action>
        </View>

        <ScrollView
          horizontal
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {catalog.data?.filters.map(({ key, label }) => {
            const selected = key === filter;
            return (
              <Action
                key={key}
                label={label}
                accessibilityState={{ selected }}
                onPress={() => setFilter(selected ? 'all' : key)}
                style={[styles.chip, selected && styles.selectedChip]}
              >
                <Text style={[styles.chipText, selected && styles.selectedText]}>{label}</Text>
              </Action>
            );
          })}
        </ScrollView>
      </SafeAreaView>

      <FlatList
        key={JSON.stringify([term, filter])}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingTop: 8, paddingBottom: bottom + 65 }}
        data={response?.results}
        ListHeaderComponent={response && <ResultHighlights response={response} />}
        ListEmptyComponent={emptyContent()}
        renderItem={({ item: result }) => <CatalogRow result={result} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  panel: { backgroundColor: '#211E21', paddingBottom: 6 },
  searchRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 14, minHeight: 48 },
  field: {
    flex: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: 10, minHeight: 44,
  },
  fieldBackground: {
    ...StyleSheet.absoluteFill, top: 6, bottom: 6,
    backgroundColor: '#373438', borderRadius: 8, borderCurve: 'continuous',
  },
  input: { flex: 1, minHeight: 44, fontSize: 16, color: 'white', paddingVertical: 6 },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  cancel: { minHeight: 44, justifyContent: 'center' },
  cancelText: { fontSize: 15, color: 'white', fontWeight: '600' },
  chips: { paddingHorizontal: 16, gap: 8, paddingVertical: 6, minHeight: 44 },
  chip: {
    backgroundColor: '#403E41', minHeight: 32, borderRadius: 16, borderCurve: 'continuous',
    justifyContent: 'center', paddingHorizontal: 15,
  },
  chipText: { color: 'white', fontSize: 13, fontWeight: '500' },
  selectedChip: { backgroundColor: colors.accent },
  selectedText: { color: 'black' },
  message: { textAlign: 'center', padding: 32, alignItems: 'center', gap: 10 },
  artistRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, minHeight: 64 },
  artistLink: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 48, height: 48, borderRadius: 24, borderCurve: 'continuous' },
  name: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  artistName: { fontSize: 16, fontWeight: '700', color: 'white' },
  event: { paddingHorizontal: 16 },
  featuring: { marginTop: 16, marginBottom: 13, gap: 14 },
  heading: { paddingHorizontal: 16, fontWeight: '700', fontSize: 20, color: 'white' },
  carousel: { paddingHorizontal: 16, gap: 14 },
  playlist: { width: 114, gap: 8 },
  square: { width: 114, height: 114, borderRadius: 3, borderCurve: 'continuous' },
  playlistTitle: { fontSize: 13, fontWeight: '500', color: 'white' },
  result: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 6, minHeight: 64 },
  cover: { width: 48, height: 48, borderRadius: 3, borderCurve: 'continuous' },
  details: { flex: 1, marginLeft: 12, gap: 3 },
  title: { color: 'white', fontSize: 16, fontWeight: '500' },
  subtitle: { color: colors.textSecondary, fontSize: 13 },
});
