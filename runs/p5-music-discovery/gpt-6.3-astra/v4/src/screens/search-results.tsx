import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/ui/action-button';
import { fetchDiscover, searchCatalog } from '@/lib/api/client';
import { useMusicActions } from '@/lib/api/music-actions';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type {
  ArtistEventItem,
  FeaturingSection,
  SearchFilterKey,
  SearchResultItem,
  TopArtistSummary,
} from '@/types/music';

export default function SearchResultsScreen() {
  const { q = '' } = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(q);
  const [filter, setFilter] = useState<SearchFilterKey>('all');
  const searchInput = useRef<TextInputInstance>(null);
  const { toggleSaved, toggleFollow } = useMusicActions();
  const { data: discover } = useQuery({ queryKey: ['discover'], queryFn: fetchDiscover });
  const search = useQuery({
    queryKey: ['catalog', 'search', query, filter],
    queryFn: () => searchCatalog(query, filter),
    placeholderData: keepPreviousData,
    retry: false,
  });

  // Keep the filter strip in place while the next result set loads.
  const results = search.isPlaceholderData ? undefined : search.data;
  const artist = results?.topArtist;
  const event = results?.upcomingEvent;
  const featuring = results?.featuring;

  function showResultMenu(result: SearchResultItem) {
    Alert.alert(result.title, undefined, [
      {
        text: result.isSaved ? 'Remove from Library' : 'Save to Library',
        onPress: () => toggleSaved(result.id),
      },
      { text: 'Go to Artist', onPress: () => openArtist(result.artistSlug) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.header} edges={['top']}>
        <View style={styles.searchBar}>
          <View style={styles.searchField}>
            <TextInput
              ref={searchInput}
              accessibilityLabel="Search"
              style={styles.input}
              placeholder={discover?.searchPlaceholder}
              placeholderTextColor={colors.textSecondary}
              value={query}
              onChangeText={setQuery}
              autoFocus={!q}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              keyboardAppearance="dark"
            />
            {query.length > 0 && (
              <ActionButton
                accessibilityLabel="Clear search"
                style={styles.clearButton}
                onPress={() => {
                  setQuery('');
                  searchInput.current?.focus();
                }}
              >
                <SymbolView name="xmark" size={15} tintColor={colors.textSecondary} />
              </ActionButton>
            )}
          </View>

          <ActionButton onPress={() => router.dismissTo('/search')} style={styles.cancelButton}>
            <Text style={styles.label}>Cancel</Text>
          </ActionButton>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.filters}
        >
          {search.data?.filters.map(({ key, label }) => {
            const isActive = filter === key;
            return (
              <ActionButton
                key={key}
                accessibilityState={{ selected: isActive }}
                onPress={() => setFilter(isActive ? 'all' : key)}
                style={[styles.chip, isActive && styles.activeChip]}
              >
                <Text style={[styles.label, isActive && styles.activeLabel]}>{label}</Text>
              </ActionButton>
            );
          })}
        </ScrollView>
      </SafeAreaView>

      <FlatList
        key={JSON.stringify([query, filter])}
        data={results?.results}
        keyExtractor={(result) => result.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <>
            {artist && <ArtistRow artist={artist} onFollow={() => toggleFollow(artist.slug)} />}
            {event && <EventRow event={event} onSave={() => toggleSaved(event.id)} />}
            {featuring && <FeaturedPlaylists featuring={featuring} />}
          </>
        }
        ListEmptyComponent={
          search.isError ? (
            <View style={styles.status}>
              <Text style={styles.subtitle}>Unable to load search results.</Text>
              <ActionButton style={styles.follow} onPress={() => search.refetch()}>
                <Text style={styles.boldLabel}>Retry</Text>
              </ActionButton>
            </View>
          ) : !results ? (
            <ActivityIndicator style={styles.status} color={colors.accent} />
          ) : !artist && !event && !featuring ? (
            <Text style={[styles.status, styles.subtitle]}>
              {results.query ? 'No results' : 'Search for music'}
            </Text>
          ) : undefined
        }
        renderItem={({ item: result }) => (
          <View style={styles.row}>
            <Image source={IMAGE_ASSETS[result.imageKey]} style={styles.artwork} />
            <View style={styles.details}>
              <Text numberOfLines={1} style={styles.title}>{result.title}</Text>
              <Text numberOfLines={1} style={styles.subtitle}>{result.subtitle}</Text>
            </View>

            {result.hasOverflowMenu && (
              <ActionButton
                accessibilityLabel={`More options for ${result.title}`}
                hitSlop={13}
                style={styles.iconButton}
                onPress={() => showResultMenu(result)}
              >
                <SymbolView name="ellipsis" size={17} tintColor={colors.textSecondary} />
              </ActionButton>
            )}
            <SaveButton title={result.title} isSaved={result.isSaved} onSave={() => toggleSaved(result.id)} />
          </View>
        )}
      />
    </View>
  );
}

function openArtist(slug: string) {
  router.push({ pathname: '/search/artist/[slug]', params: { slug } });
}

function ArtistRow({ artist, onFollow }: { artist: TopArtistSummary; onFollow: () => void }) {
  return (
    <View style={styles.row}>
      <ActionButton
        accessibilityLabel={artist.name}
        style={styles.artistButton}
        onPress={() => openArtist(artist.slug)}
      >
        <Image source={IMAGE_ASSETS[artist.imageKey]} style={styles.avatar} />
        <View style={styles.details}>
          <View style={styles.artistName}>
            <Text numberOfLines={1} style={styles.title}>{artist.name}</Text>
            {artist.verified && (
              <SymbolView name="checkmark.seal.fill" size={12} tintColor={colors.verifiedBlue} />
            )}
          </View>
          <Text style={styles.subtitle}>{artist.subtitle}</Text>
        </View>
      </ActionButton>

      <ActionButton
        style={styles.follow}
        accessibilityState={{ selected: artist.isFollowing }}
        onPress={onFollow}
      >
        <Text style={styles.boldLabel}>{artist.isFollowing ? 'Following' : 'Follow'}</Text>
      </ActionButton>
    </View>
  );
}

function EventRow({ event, onSave }: { event: ArtistEventItem; onSave: () => void }) {
  return (
    <View style={styles.row}>
      <View style={styles.date}>
        <Text style={styles.month}>{event.monthShort}</Text>
        <Text style={styles.day}>{event.dayOfMonth}</Text>
      </View>
      <View style={styles.details}>
        <Text style={styles.title}>{event.title}</Text>
        <Text style={styles.subtitle}>{event.subtitle}</Text>
      </View>
      <SaveButton
        title={`${event.title} ${event.monthShort} ${event.dayOfMonth}`}
        isSaved={event.isSaved}
        onSave={onSave}
      />
    </View>
  );
}

function SaveButton({ title, isSaved, onSave }: { title: string; isSaved: boolean; onSave: () => void }) {
  return (
    <ActionButton
      accessibilityLabel={`${isSaved ? 'Remove' : 'Save'} ${title}`}
      accessibilityState={{ checked: isSaved }}
      hitSlop={13}
      style={styles.iconButton}
      onPress={onSave}
    >
      <SymbolView
        name={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        size={19}
        tintColor={isSaved ? colors.accent : colors.textSecondary}
      />
    </ActionButton>
  );
}

function FeaturedPlaylists({ featuring }: { featuring: FeaturingSection }) {
  const { width } = useWindowDimensions();
  const cardWidth = (width - 54) / 3;
  return (
    <View style={styles.featured}>
      <Text accessibilityRole="header" style={styles.heading}>{featuring.heading}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cards}>
        {featuring.items.map((playlist) => (
          <View key={playlist.id} style={{ width: cardWidth }}>
            <Image source={IMAGE_ASSETS[playlist.imageKey]} style={styles.playlistCover} />
            <Text numberOfLines={2} style={styles.boldLabel}>{playlist.title}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { backgroundColor: '#211E21' },
  searchBar: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 8, gap: 12 },
  searchField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#373438',
    borderRadius: 8,
    borderCurve: 'continuous',
  },
  input: { flex: 1, minHeight: 32, paddingLeft: 11, fontSize: 16, color: colors.textPrimary },
  clearButton: { width: 35, minHeight: 32, alignItems: 'center', justifyContent: 'center' },
  cancelButton: { minWidth: 40, justifyContent: 'center' },
  filters: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8, gap: 8, minHeight: 56 },
  chip: {
    justifyContent: 'center',
    minHeight: 32,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: '#403E41',
  },
  activeChip: { backgroundColor: colors.accent },
  activeLabel: { color: colors.background },
  label: { fontSize: 13, letterSpacing: -0.2, color: colors.textPrimary },
  boldLabel: { fontSize: 13, letterSpacing: -0.35, lineHeight: 18, fontWeight: '700', color: colors.textPrimary },
  list: { paddingTop: 8, paddingBottom: 100 },
  status: { padding: 32, gap: 16, alignItems: 'center', textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingHorizontal: 16 },
  artwork: { width: 48, height: 48 },
  details: { flex: 1, marginLeft: 12, gap: 2 },
  title: { fontSize: 16, lineHeight: 20, color: colors.textPrimary, flexShrink: 1 },
  subtitle: { fontSize: 13, lineHeight: 16, color: colors.textSecondary },
  iconButton: { width: 18, height: 44, marginLeft: 23, justifyContent: 'center', alignItems: 'center' },
  artistButton: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 48, height: 48, borderRadius: 24 },
  artistName: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  follow: {
    minHeight: 34,
    minWidth: 72,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#88868A',
    borderRadius: 17,
  },
  date: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#211E21',
    borderRadius: 4,
    borderCurve: 'continuous',
  },
  month: { fontSize: 10, fontWeight: '700', color: colors.textPrimary },
  day: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  featured: { paddingTop: 12, paddingBottom: 11, gap: 12 },
  heading: { paddingHorizontal: 16, letterSpacing: -0.6, fontSize: 20, fontWeight: '700', lineHeight: 24, color: colors.textPrimary },
  cards: { paddingHorizontal: 16, gap: 16 },
  playlistCover: { aspectRatio: 1, width: '100%', marginBottom: 8 },
});
