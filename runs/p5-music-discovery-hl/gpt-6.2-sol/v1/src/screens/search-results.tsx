import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { FlatList, Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Control, FollowButton, Icon, IconButton } from '@/components/ui/controls';
import { FeedState } from '@/components/ui/feed-state';
import { PillButton } from '@/components/ui/pill-button';
import { saveAction, showMenu, useCatalogActions } from '@/features/discovery/catalog-actions';
import { EventRow, rowStyles, SaveButton } from '@/features/discovery/catalog-row';
import { searchCatalog } from '@/lib/api/client';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { FeaturingSection, SearchFilterKey } from '@/types/music';

function openArtist(slug: string) {
  Keyboard.dismiss();
  router.push({ pathname: '/search/artist/[slug]', params: { slug } });
}

function Featuring({ section }: { section: FeaturingSection }) {
  const { width } = useWindowDimensions();
  const size = (width - 54) / 3;

  return (
    <View style={styles.featuring}>
      <Text accessibilityRole="header" style={styles.heading}>{section.heading}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.carousel}>
        {section.items.map((item) => (
          <View key={item.id} style={{ width: size }}>
            <Image source={IMAGE_ASSETS[item.imageKey]} style={{ width: size, height: size }} />
            <Text numberOfLines={2} style={styles.playlist}>{item.title}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

export function SearchResults({ initialQuery }: { initialQuery: string }) {
  const [input, setInput] = useState(initialQuery);
  const [filter, setFilter] = useState<SearchFilterKey>('all');
  const query = input.trim();
  const { bottom } = useSafeAreaInsets();
  const { follow, save } = useCatalogActions();
  const search = useQuery({
    queryKey: ['search', query, filter],
    queryFn: () => searchCatalog(query, filter),
    placeholderData: keepPreviousData,
  });
  const data = search.isPlaceholderData ? undefined : search.data;
  const artist = data?.topArtist;
  const event = data?.upcomingEvent;
  const hasHighlights = Boolean(artist || event || data?.featuring);

  function cancel() {
    Keyboard.dismiss();
    router.dismissTo('/search');
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <View style={styles.searchRow}>
          <View style={styles.field}>
            <TextInput
              accessibilityLabel="Search catalog"
              autoFocus={!initialQuery.trim()}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              placeholder="Search"
              placeholderTextColor={colors.textSecondary}
              value={input}
              onChangeText={setInput}
              style={styles.input}
            />
            {!!input && <View style={styles.clear}><IconButton name="xmark" size={17} color={colors.textSecondary} label="Clear search" onPress={() => setInput('')} /></View>}
          </View>
          <Control onPress={cancel} style={styles.cancel}><Text style={styles.cancelText}>Cancel</Text></Control>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.filters}>
          {search.data?.filters.map((option) => (
            <PillButton
              key={option.key}
              label={option.label}
              selected={filter === option.key}
              onPress={() => setFilter(filter === option.key ? 'all' : option.key)}
            />
          ))}
        </ScrollView>
      </SafeAreaView>

      <FlatList
        data={data?.results ?? []}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 8, paddingBottom: 80 + bottom }}
        ListHeaderComponent={
          <>
            {artist && (
              <View style={[rowStyles.row, styles.artistRow]}>
                <Control accessibilityLabel={artist.name} onPress={() => openArtist(artist.slug)} style={styles.artistTarget}>
                  <Image source={IMAGE_ASSETS[artist.imageKey]} style={[rowStyles.artwork, styles.avatar]} />
                  <View style={rowStyles.copy}>
                    <View style={styles.verifiedLine}>
                      <Text style={rowStyles.title}>{artist.name}</Text>
                      {artist.verified && <Icon name="checkmark.seal.fill" size={12} color={colors.verifiedBlue} />}
                    </View>
                    <Text style={rowStyles.subtitle}>{artist.subtitle}</Text>
                  </View>
                </Control>
                <FollowButton following={artist.isFollowing} onPress={() => follow(artist.slug)} />
              </View>
            )}
            {event && <EventRow event={event} onSave={() => save(event.id)} />}
            {data?.featuring && <Featuring section={data.featuring} />}
          </>
        }
        ListEmptyComponent={hasHighlights ? undefined : (
          <FeedState
            loading={search.isPending || search.isPlaceholderData}
            message={search.isError ? 'Unable to load search results.' : query ? 'No results found' : 'Search for something to listen to'}
            retry={search.isError ? () => void search.refetch() : undefined}
          />
        )}
        renderItem={({ item }) => (
          <View style={rowStyles.row}>
            <Image source={IMAGE_ASSETS[item.imageKey]} style={[rowStyles.artwork, item.type === 'playlist' && styles.playlistArt]} />
            <View style={rowStyles.copy}>
              <Text style={rowStyles.title}>{item.title}</Text>
              <Text style={rowStyles.subtitle}>{item.subtitle}</Text>
            </View>
            {item.hasOverflowMenu && (
              <IconButton label={`More options for ${item.title}`} name="ellipsis" size={18} color={colors.textSecondary} onPress={() => showMenu(item.title, [
                saveAction(item.isSaved, () => save(item.id)),
                { label: 'Go to Artist', run: () => openArtist(item.artistSlug) },
              ])} />
            )}
            <SaveButton title={item.title} saved={item.isSaved} onPress={() => save(item.id)} />
          </View>
        )}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { backgroundColor: '#221f23', paddingTop: 2, paddingBottom: 8 },
  searchRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 14 },
  field: { flex: 1, minHeight: 32, borderRadius: 8, borderCurve: 'continuous', backgroundColor: '#363438', flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, paddingLeft: 11, paddingRight: 44, paddingVertical: 5, color: colors.textPrimary, fontSize: 16 },
  clear: { position: 'absolute', right: 0 },
  cancel: { minHeight: 48, justifyContent: 'center' },
  cancelText: { fontSize: 13, color: colors.textPrimary },
  filters: { paddingHorizontal: 16, gap: 8, paddingTop: 7 },
  artistRow: { paddingRight: 16 },
  artistTarget: { flex: 1, flexDirection: 'row', alignItems: 'center', marginRight: 8 },
  avatar: { borderRadius: 24 },
  verifiedLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  featuring: { paddingTop: 12, paddingBottom: 12 },
  heading: { fontSize: 20, fontWeight: '700', letterSpacing: -0.5, color: colors.textPrimary, marginLeft: 16, marginBottom: 12 },
  carousel: { paddingLeft: 16, paddingRight: 6, gap: 16 },
  playlist: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: colors.textPrimary, marginTop: 8 },
  playlistArt: { borderRadius: 4, borderCurve: 'continuous' },
});
