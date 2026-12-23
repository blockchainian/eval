import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Action, EventRow, Follow, openArtist, Overflow, SaveButton } from '@/components/catalog';
import { searchCatalog } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import type { SearchFilterKey, SearchResponse, SearchResultItem } from '@/types/music';

function Highlights({ topArtist, upcomingEvent, featuring }: SearchResponse) {
  return (
    <>
      {topArtist && (
        <View style={styles.row}>
          <Action style={styles.artist} label={topArtist.name} onPress={() => openArtist(topArtist.slug)}>
            <Image source={IMAGE_ASSETS[topArtist.imageKey]} style={[styles.cover, { borderRadius: 24 }]} />
            <View style={styles.details}>
              <View style={styles.name}>
                <Text style={styles.title}>{topArtist.name}</Text>
                {topArtist.verified && <SymbolView name="checkmark.seal.fill" size={16}
                  type="palette" colors={['white', '#1978F4']} />}
              </View>
              <Text style={styles.subtitle}>{topArtist.subtitle}</Text>
            </View>
          </Action>
          <Follow slug={topArtist.slug} following={topArtist.isFollowing} />
        </View>
      )}

      {upcomingEvent && <View style={styles.inset}><EventRow event={upcomingEvent} /></View>}

      {featuring && (
        <View style={styles.feature}>
          <Text accessibilityRole="header" style={styles.heading}>{featuring.heading}</Text>
          <FlatList horizontal showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled" contentContainerStyle={styles.carousel}
            data={featuring.items} renderItem={({ item }) => (
              <View style={styles.playlist}>
                <Image source={IMAGE_ASSETS[item.imageKey]} style={styles.artwork} />
                <Text numberOfLines={2} style={styles.caption}>{item.title}</Text>
              </View>
            )} />
        </View>
      )}
    </>
  );
}

function ResultRow({ result }: { result: SearchResultItem }) {
  return (
    <View style={styles.row}>
      <Image source={IMAGE_ASSETS[result.imageKey]} style={styles.cover} />
      <View style={styles.details}>
        <Text numberOfLines={1} style={styles.title}>{result.title}</Text>
        <Text numberOfLines={1} style={styles.subtitle}>{result.subtitle}</Text>
      </View>
      {result.hasOverflowMenu && <Overflow entry={result} />}
      <SaveButton entry={result} />
    </View>
  );
}

export default function SearchResults() {
  const { q = '' } = useLocalSearchParams<{ q: string }>();
  return <CatalogSearch key={q} initialQuery={q} />;
}

function CatalogSearch({ initialQuery }: { initialQuery: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<SearchFilterKey>('all');
  const { bottom } = useSafeAreaInsets();
  const search = useQuery({
    queryKey: ['search', query, filter],
    queryFn: () => searchCatalog(query, filter),
    placeholderData: keepPreviousData,
    retry: false,
  });
  const catalog = search.isPlaceholderData ? undefined : search.data;
  const hasHighlights = catalog?.topArtist || catalog?.upcomingEvent || catalog?.featuring;

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.panel}>
        <View style={styles.inputRow}>
          <View style={styles.field}>
            <SymbolView name="magnifyingglass" tintColor="white" size={18} />
            <TextInput accessibilityLabel="Search" style={styles.input} autoFocus={!initialQuery}
              autoCapitalize="none" autoCorrect={false} returnKeyType="search"
              value={query} onChangeText={setQuery} placeholder="Search" placeholderTextColor="#bbb" />
            {!!query && (
              <Action label="Clear" onPress={() => setQuery('')} style={{ width: 32, height: 32 }}>
                <SymbolView name="xmark" size={16} tintColor="white" />
              </Action>
            )}
          </View>
          <Action label="Cancel" onPress={() => router.dismissTo('/search')} style={{ height: 44 }}>
            <Text style={styles.cancel}>Cancel</Text>
          </Action>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled" contentContainerStyle={styles.filters}>
          {search.data?.filters.map(({ key, label }) => {
            const active = key === filter;
            return (
              <Action key={key} label={label} selected={active}
                style={{ ...styles.chip, backgroundColor: active ? '#1ED860' : '#403E41' }}
                onPress={() => setFilter(active ? 'all' : key)}>
                <Text style={[styles.caption, active && { color: 'black' }]}>{label}</Text>
              </Action>
            );
          })}
        </ScrollView>
      </SafeAreaView>

      <FlatList keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingTop: 8, paddingBottom: bottom + 65 }}
        data={catalog?.results} renderItem={({ item }) => <ResultRow result={item} />}
        ListHeaderComponent={catalog && <Highlights {...catalog} />}
        ListEmptyComponent={hasHighlights ? undefined : (
          <View style={styles.notice}>
            {search.isError ? (
              <Action label="Retry" onPress={() => void search.refetch()} style={{ minHeight: 44 }}>
                <Text style={styles.title}>Unable to load search results.</Text>
                <Text style={styles.subtitle}>Retry</Text>
              </Action>
            ) : catalog ? (
              <Text style={styles.title}>{query.trim() ? 'No results' : 'Search for music'}</Text>
            ) : <ActivityIndicator color="white" />}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#141115' },
  panel: { backgroundColor: '#211E21', paddingBottom: 6 },
  inputRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 14 },
  field: {
    flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 32, paddingLeft: 9,
    backgroundColor: '#373438', borderRadius: 8, borderCurve: 'continuous',
  },
  input: { flex: 1, color: 'white', fontSize: 16, minHeight: 32, paddingHorizontal: 7 },
  cancel: { color: 'white', fontWeight: '600', fontSize: 14 },
  filters: { gap: 8, paddingHorizontal: 16, paddingVertical: 7, minHeight: 46 },
  chip: { minHeight: 32, paddingHorizontal: 15, borderRadius: 16, borderCurve: 'continuous' },
  inset: { paddingHorizontal: 16 },
  row: { flexDirection: 'row', paddingHorizontal: 16, minHeight: 64, alignItems: 'center' },
  artist: { flexDirection: 'row', flex: 1 },
  cover: { width: 48, height: 48, borderRadius: 3, borderCurve: 'continuous' },
  details: { flex: 1, marginLeft: 12, gap: 4 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  title: { color: 'white', fontSize: 16, fontWeight: '600', flexShrink: 1 },
  subtitle: { color: '#b3b3b3', fontSize: 13 },
  feature: { marginVertical: 16, gap: 14 },
  heading: { color: 'white', fontWeight: '700', fontSize: 20, marginLeft: 16 },
  carousel: { paddingHorizontal: 16, gap: 14 },
  playlist: { width: 114, gap: 7 },
  artwork: { width: 114, height: 114 },
  caption: { color: 'white', fontSize: 13, fontWeight: '600' },
  notice: { padding: 32, alignItems: 'center' },
});
