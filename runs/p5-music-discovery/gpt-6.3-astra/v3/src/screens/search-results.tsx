import { useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EventRow, FollowButton, MusicButton, ResultActions } from '@/components/music-controls';
import { fetchDiscover, searchCatalog } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { FeaturingSection, SearchFilterKey, TopArtistSummary } from '@/types/music';

export default function SearchResultsScreen() {
  const { q = '' } = useLocalSearchParams<{ q?: string }>();
  return <CatalogSearch key={q} initialQuery={q} />;
}

function CatalogSearch({ initialQuery }: { initialQuery: string }) {
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<SearchFilterKey>('all');
  const discovery = useQuery({
    queryKey: ['discover'],
    queryFn: fetchDiscover,
    enabled: !query.trim(),
  });
  const search = useQuery({
    queryKey: ['search', query, filter],
    queryFn: () => searchCatalog(query, filter),
    placeholderData: keepPreviousData,
    retry: false,
  });

  // Retain the filter bar while a new query is in flight.
  const catalog = search.isPlaceholderData ? undefined : search.data;
  const hasHeader = catalog?.topArtist || catalog?.upcomingEvent || catalog?.featuring;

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
            <TextInput
              ref={inputRef}
              accessibilityLabel="Search"
              style={styles.input}
              placeholder={discovery.data?.searchPlaceholder}
              placeholderTextColor={colors.textSecondary}
              autoFocus={!initialQuery.trim()}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              value={query}
              onChangeText={changeQuery}
            />
            {query.length > 0 && (
              <MusicButton
                accessibilityLabel="Clear search"
                hitSlop={6}
                style={styles.clearButton}
                onPress={() => {
                  changeQuery('');
                  inputRef.current?.focus();
                }}
              >
                <SymbolView name="xmark" tintColor={colors.textSecondary} size={16} />
              </MusicButton>
            )}
          </View>

          <MusicButton
            accessibilityLabel="Cancel"
            hitSlop={6}
            style={styles.cancelButton}
            onPress={() => router.dismissTo('/search')}
          >
            <Text style={styles.label}>Cancel</Text>
          </MusicButton>
        </View>

        <ScrollView
          horizontal
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
        >
          {search.data?.filters.map(({ key, label }) => {
            const isSelected = key === filter;
            return (
              <MusicButton
                key={key}
                accessibilityLabel={label}
                accessibilityState={{ selected: isSelected }}
                style={[styles.chip, isSelected && styles.activeChip]}
                hitSlop={{ top: 6, bottom: 6 }}
                onPress={() => setFilter(isSelected ? 'all' : key)}
              >
                <Text style={[styles.label, isSelected && styles.activeLabel]}>{label}</Text>
              </MusicButton>
            );
          })}
        </ScrollView>
      </SafeAreaView>

      <FlatList
        data={catalog?.results}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <>
            {catalog?.topArtist && <ArtistRow artist={catalog.topArtist} />}
            {catalog?.upcomingEvent && <EventRow event={catalog.upcomingEvent} />}
            {catalog?.featuring && <FeaturedPlaylists section={catalog.featuring} />}
          </>
        }
        renderItem={({ item }) => (
          <View style={styles.resultRow}>
            <Image
              source={IMAGE_ASSETS[item.imageKey]}
              style={[styles.cover, item.type === 'profile' && styles.avatar]}
            />
            <View style={styles.description}>
              <Text numberOfLines={1} style={styles.title}>{item.title}</Text>
              <Text numberOfLines={1} style={styles.subtitle}>{item.subtitle}</Text>
            </View>
            <ResultActions result={item} />
          </View>
        )}
        ListEmptyComponent={
          hasHeader ? undefined : (
            <View style={styles.status}>
              {search.isError ? (
                <>
                  <Text accessibilityRole="alert" style={styles.title}>Search failed</Text>
                  <MusicButton
                    accessibilityLabel="Retry"
                    style={styles.retryButton}
                    onPress={() => search.refetch()}
                  >
                    <Text style={styles.label}>Retry</Text>
                  </MusicButton>
                </>
              ) : !catalog ? (
                <ActivityIndicator color={colors.textPrimary} />
              ) : (
                <Text style={styles.title}>
                  {catalog.query ? 'No results found' : discovery.data?.searchPlaceholder}
                </Text>
              )}
            </View>
          )
        }
      />
    </View>
  );
}

function ArtistRow({ artist }: { artist: TopArtistSummary }) {
  return (
    <View style={styles.artistRow}>
      <MusicButton
        accessibilityLabel={artist.name}
        style={styles.artistLink}
        onPress={() => router.push({
          pathname: '/search/artist/[slug]',
          params: { slug: artist.slug },
        })}
      >
        <Image source={IMAGE_ASSETS[artist.imageKey]} style={[styles.cover, styles.avatar]} />
        <View style={styles.description}>
          <View style={styles.artistName}>
            <Text style={styles.title}>{artist.name}</Text>
            {artist.verified && (
              <SymbolView name="checkmark.seal.fill" size={12} tintColor={colors.verifiedBlue} />
            )}
          </View>
          <Text style={styles.subtitle}>{artist.subtitle}</Text>
        </View>
      </MusicButton>
      <FollowButton slug={artist.slug} isFollowing={artist.isFollowing} />
    </View>
  );
}

function FeaturedPlaylists({ section }: { section: FeaturingSection }) {
  return (
    <View style={styles.featured}>
      <Text accessibilityRole="header" style={styles.heading}>{section.heading}</Text>
      <FlatList
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.playlists}
        data={section.items}
        renderItem={({ item }) => (
          <View style={styles.playlist}>
            <Image source={IMAGE_ASSETS[item.imageKey]} style={styles.artwork} />
            <Text numberOfLines={2} style={styles.playlistTitle}>{item.title}</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { backgroundColor: '#211E21' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  field: {
    flex: 1,
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#373438',
    borderRadius: 8,
    borderCurve: 'continuous',
  },
  input: { flex: 1, paddingLeft: 11, fontSize: 16, color: colors.textPrimary },
  clearButton: { width: 34, height: 32, alignItems: 'center', justifyContent: 'center' },
  cancelButton: { minHeight: 32, justifyContent: 'center' },
  filters: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8, gap: 8, minHeight: 56 },
  chip: {
    paddingHorizontal: 16,
    minHeight: 32,
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: '#403E41',
  },
  label: { fontSize: 13, fontWeight: '400', letterSpacing: -0.1, color: colors.textPrimary },
  activeChip: { backgroundColor: colors.accent },
  activeLabel: { color: colors.background },
  list: { paddingTop: 8, paddingBottom: 110 },
  artistRow: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingHorizontal: 16 },
  artistLink: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 12 },
  artistName: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingLeft: 16,
    paddingRight: 3,
    gap: 12,
  },
  cover: { width: 48, height: 48 },
  avatar: { borderRadius: 24 },
  description: { flex: 1, gap: 2 },
  title: { fontSize: 16, lineHeight: 20, color: colors.textPrimary },
  subtitle: { fontSize: 13, lineHeight: 17, letterSpacing: -0.2, color: colors.textSecondary },
  featured: { paddingTop: 12, paddingBottom: 11, gap: 12 },
  heading: {
    marginLeft: 16,
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '700',
    letterSpacing: -0.65,
    color: colors.textPrimary,
  },
  playlists: { paddingHorizontal: 16, gap: 16 },
  playlist: { width: 113, gap: 8 },
  artwork: { width: '100%', aspectRatio: 1 },
  playlistTitle: { fontSize: 13, lineHeight: 18, fontWeight: '700', letterSpacing: -0.3, color: colors.textPrimary },
  status: { padding: 32, alignItems: 'center', gap: 8 },
  retryButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
