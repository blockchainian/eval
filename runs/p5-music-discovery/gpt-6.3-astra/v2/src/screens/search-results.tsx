import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { type ComponentRef, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, TextInput,
  useWindowDimensions, View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { EventRow, FollowButton, LibraryMenu, SaveButton } from '@/components/library-actions';
import { MusicButton } from '@/components/ui/music-button';
import { PillButton } from '@/components/ui/pill-button';
import { fetchDiscover, searchCatalog } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type {
  FeaturingSection, SearchFilterKey, SearchResponse, SearchResultItem, TopArtistSummary,
} from '@/types/music';

export default function SearchResultsScreen() {
  const { q = '' } = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(q);
  const [filter, setFilter] = useState<SearchFilterKey>('all');
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const { bottom } = useSafeAreaInsets();
  const term = query.trim();

  const { data: discover } = useQuery({
    queryKey: ['discover'],
    queryFn: fetchDiscover,
    enabled: !term,
  });
  const search = useQuery({
    queryKey: ['search', term, filter],
    queryFn: () => searchCatalog(term, filter),
    placeholderData: keepPreviousData,
    retry: false,
  });
  const catalog = search.isPlaceholderData ? undefined : search.data;

  function changeQuery(text: string) {
    setQuery(text);
    if (!text.trim()) {
      setFilter('all');
    }
  }

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <View style={styles.searchBar}>
          <View style={styles.field}>
            <View pointerEvents="none" style={styles.fieldBackground} />
            <TextInput
              ref={input}
              accessibilityLabel="Search"
              autoFocus={!q}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardAppearance="dark"
              returnKeyType="search"
              placeholder={discover?.searchPlaceholder}
              placeholderTextColor={colors.textSecondary}
              style={styles.input}
              value={query}
              onChangeText={changeQuery}
            />
            {query.length > 0 && (
              <MusicButton
                accessibilityLabel="Clear search"
                style={styles.clear}
                onPress={() => {
                  changeQuery('');
                  input.current?.focus();
                }}
              >
                <SymbolView name="xmark" size={16} tintColor={colors.textSecondary} />
              </MusicButton>
            )}
          </View>

          <MusicButton accessibilityLabel="Cancel" style={styles.cancel} onPress={() => router.dismissTo('/search')}>
            <Text style={styles.controlLabel}>Cancel</Text>
          </MusicButton>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.filters}
        >
          {search.data?.filters.map(({ key, label }) => (
            <PillButton
              key={key}
              label={label}
              selected={filter === key}
              onPress={() => setFilter(filter === key ? 'all' : key)}
            />
          ))}
        </ScrollView>
      </SafeAreaView>

      <FlatList
        key={JSON.stringify([term, filter])}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingTop: 8, paddingBottom: bottom + 72 }}
        data={catalog?.results}
        ListHeaderComponent={catalog && <CatalogHeader catalog={catalog} />}
        renderItem={({ item }) => <CatalogRow result={item} />}
        ListEmptyComponent={
          search.isError ? (
            <MusicButton style={styles.message} onPress={() => search.refetch()}>
              <Text style={styles.title}>Unable to load search results.</Text>
              <Text style={styles.subtitle}>Try again</Text>
            </MusicButton>
          ) : !catalog ? (
            <ActivityIndicator style={styles.message} color="white" />
          ) : term && !catalog.topArtist && !catalog.upcomingEvent && !catalog.featuring ? (
            <Text style={[styles.message, styles.title]}>No results found</Text>
          ) : undefined
        }
      />
    </View>
  );
}

function CatalogHeader({ catalog }: { catalog: SearchResponse }) {
  return (
    <>
      {catalog.topArtist && <ArtistRow artist={catalog.topArtist} />}
      {catalog.upcomingEvent && <EventRow event={catalog.upcomingEvent} />}
      {catalog.featuring && <FeaturedPlaylists section={catalog.featuring} />}
    </>
  );
}

function ArtistRow({ artist }: { artist: TopArtistSummary }) {
  return (
    <View style={styles.artistRow}>
      <MusicButton
        accessibilityLabel={artist.name}
        style={styles.artistLink}
        onPress={() => openArtist(artist.slug)}
      >
        <Image source={IMAGE_ASSETS[artist.imageKey]} style={[styles.cover, styles.avatar]} />
        <View style={styles.details}>
          <View style={styles.artistName}>
            <Text style={styles.title}>{artist.name}</Text>
            {artist.verified && (
              <SymbolView name="checkmark.seal.fill" size={12} tintColor={colors.verifiedBlue} />
            )}
          </View>
          <Text style={styles.subtitle}>{artist.subtitle}</Text>
        </View>
      </MusicButton>
      <FollowButton artist={artist} />
    </View>
  );
}

function FeaturedPlaylists({ section }: { section: FeaturingSection }) {
  const { width } = useWindowDimensions();
  const cardWidth = (width - 54) / 3;

  return (
    <View style={styles.featured}>
      <Text accessibilityRole="header" style={styles.heading}>{section.heading}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.cards}
      >
        {section.items.map((playlist) => (
          <MusicButton
            key={playlist.id}
            accessibilityLabel={playlist.title}
            style={{ width: cardWidth }}
            onPress={() => openArtist(playlist.artistSlug)}
          >
            <Image source={IMAGE_ASSETS[playlist.imageKey]} style={{ aspectRatio: 1, width: cardWidth }} />
            <Text numberOfLines={2} style={styles.cardTitle}>{playlist.title}</Text>
          </MusicButton>
        ))}
      </ScrollView>
    </View>
  );
}

function CatalogRow({ result }: { result: SearchResultItem }) {
  return (
    <View style={styles.resultRow}>
      <Image
        source={IMAGE_ASSETS[result.imageKey]}
        style={[styles.cover, result.type === 'profile' && styles.avatar]}
      />
      <View style={styles.details}>
        <Text style={styles.title} numberOfLines={1}>{result.title}</Text>
        <Text style={styles.subtitle} numberOfLines={1}>{result.subtitle}</Text>
      </View>
      {result.hasOverflowMenu && (
        <LibraryMenu item={result} onGoToArtist={() => openArtist(result.artistSlug)} />
      )}
      <SaveButton item={result} />
    </View>
  );
}

function openArtist(slug: string) {
  router.push({ pathname: '/search/artist/[slug]', params: { slug } });
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { backgroundColor: colors.surface },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 2,
    gap: 14,
  },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  fieldBackground: {
    ...StyleSheet.absoluteFill,
    top: 6,
    bottom: 6,
    backgroundColor: '#373438',
    borderRadius: 8,
    borderCurve: 'continuous',
  },
  input: { flex: 1, paddingLeft: 11, minHeight: 44, color: 'white', fontSize: 16 },
  clear: { width: 44, height: 44, paddingLeft: 8, alignItems: 'center', justifyContent: 'center' },
  cancel: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end' },
  controlLabel: { color: 'white', fontSize: 13.5 },
  filters: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8, gap: 8, minHeight: 50 },
  artistRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  artistLink: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  cover: { width: 48, height: 48, borderRadius: 3, borderCurve: 'continuous' },
  avatar: { borderRadius: 24 },
  details: { flex: 1, marginLeft: 12 },
  artistName: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  title: { fontSize: 16, color: 'white', lineHeight: 21 },
  subtitle: { fontSize: 13, color: colors.textSecondary, lineHeight: 18 },
  featured: { paddingVertical: 12 },
  heading: { marginLeft: 16, fontSize: 20, lineHeight: 24, fontWeight: '700', color: 'white' },
  cards: { paddingHorizontal: 16, paddingTop: 12, gap: 16 },
  cardTitle: { marginTop: 8, fontSize: 13, lineHeight: 18, fontWeight: '700', color: 'white' },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingLeft: 16,
    paddingRight: 3,
  },
  message: { margin: 32, alignItems: 'center', textAlign: 'center' },
});
