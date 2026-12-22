import { useState } from 'react';
import { FlatList, Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Artwork, Feedback, Heading, Icon, IconButton, Tap } from '@/components/ui/music-ui';
import { CatalogRow, EventRow, FollowButton, openMenu, SaveButton } from '@/components/ui/catalog-row';
import { searchCatalog } from '@/lib/api/client';
import { useCatalogActions } from '@/screens/catalog-actions';
import { colors } from '@/theme';
import type { SearchFilterKey, SearchResponse } from '@/types/music';

type ResultSections = Pick<SearchResponse, 'topArtist' | 'upcomingEvent' | 'featuring'>;

function FeaturedResults({ sections, onArtist, actions }: {
  sections?: ResultSections;
  onArtist: (slug: string) => void;
  actions: ReturnType<typeof useCatalogActions>;
}) {
  const { topArtist, upcomingEvent, featuring } = sections ?? {};

  return (
    <>
      {topArtist && (
        <CatalogRow title={topArtist.name} subtitle={topArtist.subtitle} verified={topArtist.verified}
          onPress={() => onArtist(topArtist.slug)}
          leading={<Artwork imageKey={topArtist.imageKey} style={styles.avatar} />}
          actions={<FollowButton following={topArtist.isFollowing} disabled={actions.follow.isPending}
            onPress={() => actions.follow.mutate({ slug: topArtist.slug, following: !topArtist.isFollowing })} />} />
      )}
      {upcomingEvent && <EventRow event={upcomingEvent} disabled={actions.save.isPending}
        onSave={() => actions.save.mutate({ id: upcomingEvent.id, saved: !upcomingEvent.isSaved })} />}
      {featuring && (
        <View style={styles.featured}>
          <Heading style={styles.featuredHeading}>{featuring.heading}</Heading>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.carousel}>
            {featuring.items.map((item) => (
              <Tap key={item.id} onPress={() => onArtist(item.artistSlug)} style={styles.featuredItem}>
                <Artwork imageKey={item.imageKey} style={styles.featuredImage} />
                <Text numberOfLines={2} style={styles.featuredTitle}>{item.title}</Text>
              </Tap>
            ))}
          </ScrollView>
        </View>
      )}
    </>
  );
}

export default function SearchResults({ initialQuery, onCancel, onArtist }: {
  initialQuery: string;
  onCancel: () => void;
  onArtist: (slug: string) => void;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<SearchFilterKey>('all');
  const actions = useCatalogActions();
  const term = query.trim();
  const search = useQuery({
    queryKey: ['search', term, filter],
    queryFn: () => searchCatalog(term, filter),
    placeholderData: keepPreviousData,
  });
  const data = search.isPlaceholderData ? undefined : search.data;
  const waiting = search.isPending || search.isPlaceholderData;
  const hasSections = data?.topArtist || data?.upcomingEvent || data?.featuring;

  function openArtist(slug: string) {
    Keyboard.dismiss();
    onArtist(slug);
  }

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <View style={styles.searchRow}>
          <View style={styles.field}>
            <Icon name="magnifyingglass" size={16} />
            <TextInput
              accessibilityLabel="Search query" value={query} onChangeText={setQuery} autoFocus={!initialQuery.trim()}
              autoCapitalize="none" autoCorrect={false} returnKeyType="search"
              placeholder="Search" placeholderTextColor={colors.textSecondary} style={styles.input}
            />
            {!!query && <Tap accessibilityLabel="Clear search" onPress={() => setQuery('')} hitSlop={{ top: 6, bottom: 6 }} style={styles.clear}>
              <Icon name="xmark" size={14} />
            </Tap>}
          </View>
          <Tap haptic onPress={() => { Keyboard.dismiss(); onCancel(); }} style={styles.cancel}>
            <Text style={styles.cancelLabel}>Cancel</Text>
          </Tap>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.chips}>
          {search.data?.filters.map((option) => (
            <Tap key={option.key} haptic accessibilityState={{ selected: filter === option.key }}
              onPress={() => setFilter((active) => active === option.key ? 'all' : option.key)} style={styles.chipTarget}>
              <View style={[styles.chip, filter === option.key && styles.selectedChip]}>
                <Text style={[styles.chipText, filter === option.key && styles.selectedText]}>{option.label}</Text>
              </View>
            </Tap>
          ))}
        </ScrollView>
      </SafeAreaView>
      <FlatList
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.list}
        data={data?.results ?? []}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={<FeaturedResults sections={data} onArtist={openArtist} actions={actions} />}
        ListEmptyComponent={hasSections ? undefined : waiting ? <Feedback loading /> : search.isError ? (
          <Feedback message="Unable to load search results." retry={search.refetch} />
        ) : <Feedback message={term ? 'No results found.' : 'Search for music, artists, and more.'} />}
        renderItem={({ item }) => {
          const onSave = () => actions.save.mutate({ id: item.id, saved: !item.isSaved });
          return (
            <CatalogRow title={item.title} subtitle={item.subtitle}
              leading={<Artwork imageKey={item.imageKey} style={styles.cover} />}
              actions={<>
                {item.hasOverflowMenu && (
                  <IconButton label={`More options for ${item.title}`} name="ellipsis" disabled={actions.save.isPending}
                    onPress={() => openMenu([
                      { label: item.isSaved ? 'Remove from Library' : 'Save to Library', onPress: onSave },
                      { label: 'Go to Artist', onPress: () => openArtist(item.artistSlug) },
                    ])} />
                )}
                <SaveButton title={item.title} saved={item.isSaved} disabled={actions.save.isPending} onPress={onSave} />
              </>} />
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { backgroundColor: '#211E21' },
  searchRow: { minHeight: 44, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  field: { flex: 1, minHeight: 32, flexDirection: 'row', alignItems: 'center', paddingLeft: 9, gap: 7, borderRadius: 8, borderCurve: 'continuous', backgroundColor: '#373438' },
  input: { flex: 1, minHeight: 32, paddingVertical: 4, color: '#FFF', fontSize: 14 },
  clear: { width: 44, minHeight: 32, justifyContent: 'center', alignItems: 'center' },
  cancel: { minHeight: 44, justifyContent: 'center' },
  cancelLabel: { color: '#FFF', fontSize: 14, fontWeight: '600' },
  chips: { minHeight: 48, paddingHorizontal: 16, gap: 8, alignItems: 'center' },
  chipTarget: { minHeight: 44, justifyContent: 'center' },
  chip: { minHeight: 32, borderRadius: 16, borderCurve: 'continuous', paddingHorizontal: 13, paddingVertical: 6, justifyContent: 'center', backgroundColor: '#403E41' },
  chipText: { color: '#FFF', fontSize: 13, fontWeight: '600' },
  selectedChip: { backgroundColor: '#FFF' },
  selectedText: { color: '#141115' },
  list: { paddingTop: 4, paddingBottom: 92 },
  avatar: { width: 48, height: 48, borderRadius: 24 },
  cover: { width: 48, height: 48, borderRadius: 3, borderCurve: 'continuous' },
  featured: { gap: 10, paddingTop: 12, paddingBottom: 12 },
  featuredHeading: { paddingHorizontal: 16 },
  carousel: { paddingHorizontal: 16, gap: 14 },
  featuredItem: { width: 114, gap: 6 },
  featuredImage: { width: 114, height: 114, borderRadius: 3, borderCurve: 'continuous' },
  featuredTitle: { color: '#FFF', fontSize: 13 },
});
