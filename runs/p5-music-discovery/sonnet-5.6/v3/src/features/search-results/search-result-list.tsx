import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { FollowButton } from '@/components/follow-button';
import { SaveButton } from '@/components/save-button';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { useSaveItem } from '@/hooks/use-save-item';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { showActionMenu } from '@/lib/action-menu';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing, typography } from '@/theme';
import type {
  ArtistEventItem,
  FeaturingSection,
  SearchResponse,
  SearchResultItem,
  TopArtistSummary,
} from '@/types/music';

export interface SearchResultListProps {
  searchResponse: SearchResponse;
  /** True while the response still belongs to the previous query or filter. */
  isStale: boolean;
}

export function SearchResultList({
  searchResponse,
  isStale,
}: SearchResultListProps) {
  const tabBarHeight = useTabBarHeight();
  const { query, topArtist, upcomingEvent, featuring, results } =
    searchResponse;
  const hasMatches = Boolean(
    topArtist || upcomingEvent || featuring || results.length > 0,
  );

  return (
    <FlatList
      data={results}
      keyExtractor={(result) => result.id}
      renderItem={({ item }) => <SearchResultRow searchResult={item} />}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: tabBarHeight },
      ]}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <>
          {topArtist ? <TopArtistRow topArtist={topArtist} /> : null}
          {upcomingEvent ? <EventRow upcomingEvent={upcomingEvent} /> : null}
          {featuring ? <FeaturingShelf featuring={featuring} /> : null}
        </>
      }
      ListEmptyComponent={
        query && !hasMatches && !isStale ? (
          <Text style={styles.emptyText}>No results found for “{query}”</Text>
        ) : undefined
      }
    />
  );
}

function TopArtistRow({ topArtist }: { topArtist: TopArtistSummary }) {
  return (
    <View style={styles.row}>
      <FeedbackPressable
        testID="top-artist"
        accessibilityLabel={`${topArtist.name}, ${topArtist.subtitle}`}
        onPress={() => openArtist(topArtist.slug)}
        style={styles.rowMain}
      >
        <Image
          source={IMAGE_ASSETS[topArtist.imageKey]}
          style={[styles.artwork, styles.roundArtwork]}
        />
        <View style={styles.rowText}>
          <View style={styles.artistNameLine}>
            <Text style={styles.rowTitle} numberOfLines={1}>
              {topArtist.name}
            </Text>
            {topArtist.verified ? (
              <SymbolView
                name="checkmark.seal.fill"
                tintColor={colors.verifiedBlue}
                size={14}
              />
            ) : null}
          </View>
          <Text style={styles.rowSubtitle}>{topArtist.subtitle}</Text>
        </View>
      </FeedbackPressable>

      <View style={styles.followSlot}>
        <FollowButton
          artistSlug={topArtist.slug}
          artistName={topArtist.name}
          isFollowing={topArtist.isFollowing}
        />
      </View>
    </View>
  );
}

function EventRow({ upcomingEvent }: { upcomingEvent: ArtistEventItem }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowMain}>
        <View style={[styles.artwork, styles.dateBox]}>
          <Text style={styles.dateMonth}>{upcomingEvent.monthShort}</Text>
          <Text style={styles.dateDay}>{upcomingEvent.dayOfMonth}</Text>
        </View>
        <View style={styles.rowText}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {upcomingEvent.title}
          </Text>
          <Text style={styles.rowSubtitle} numberOfLines={1}>
            {upcomingEvent.subtitle}
          </Text>
        </View>
      </View>

      <SaveButton
        itemId={upcomingEvent.id}
        itemTitle={upcomingEvent.title}
        isSaved={upcomingEvent.isSaved}
      />
    </View>
  );
}

function FeaturingShelf({ featuring }: { featuring: FeaturingSection }) {
  return (
    <View style={styles.shelf}>
      <Text accessibilityRole="header" style={styles.shelfHeading}>
        {featuring.heading}
      </Text>
      <ScrollView
        horizontal
        contentContainerStyle={styles.shelfCards}
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
      >
        {featuring.items.map((playlist) => (
          <View key={playlist.id} accessible style={styles.card}>
            <Image
              source={IMAGE_ASSETS[playlist.imageKey]}
              style={styles.cardArtwork}
            />
            <Text style={styles.cardTitle} numberOfLines={2}>
              {playlist.title}
            </Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function SearchResultRow({ searchResult }: { searchResult: SearchResultItem }) {
  const saveItem = useSaveItem();
  const { id, title, subtitle, isSaved, artistSlug } = searchResult;

  function openOverflowMenu() {
    showActionMenu(title, [
      {
        label: isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () => saveItem.mutate({ itemId: id, saved: !isSaved }),
      },
      { label: 'Go to Artist', onSelect: () => openArtist(artistSlug) },
    ]);
  }

  return (
    <View testID={`result-${id}`} style={styles.row}>
      <View style={styles.rowMain}>
        <Image
          source={IMAGE_ASSETS[searchResult.imageKey]}
          style={[
            styles.artwork,
            searchResult.type === 'profile' && styles.roundArtwork,
          ]}
        />
        <View style={styles.rowText}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.rowSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
      </View>

      {searchResult.hasOverflowMenu ? (
        <FeedbackPressable
          testID={`overflow-${id}`}
          accessibilityLabel={`More options for ${title}`}
          onPress={openOverflowMenu}
          style={styles.overflowButton}
        >
          <SymbolView
            name="ellipsis"
            tintColor={colors.textSecondary}
            size={18}
          />
        </FeedbackPressable>
      ) : null}
      <SaveButton itemId={id} itemTitle={title} isSaved={isSaved} />
    </View>
  );
}

function openArtist(artistSlug: string) {
  router.push({
    pathname: '/search/artist/[slug]',
    params: { slug: artistSlug },
  });
}

const styles = StyleSheet.create({
  content: {
    paddingTop: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    marginBottom: spacing.lg,
    paddingLeft: spacing.lg,
    paddingRight: 3,
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    flexShrink: 1,
    color: colors.textPrimary,
    fontSize: 16,
  },
  rowSubtitle: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  artwork: {
    width: 48,
    height: 48,
  },
  roundArtwork: {
    borderRadius: 24,
  },
  artistNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  followSlot: {
    marginRight: 13,
  },
  dateBox: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,
    backgroundColor: '#211E21',
  },
  dateMonth: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
  dateDay: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
  },
  overflowButton: {
    width: 40,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shelf: {
    marginTop: spacing.xs,
    marginBottom: 26,
    gap: 13,
  },
  shelfHeading: {
    ...typography.sectionTitle,
    paddingHorizontal: spacing.lg,
    color: colors.textPrimary,
  },
  shelfCards: {
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  card: {
    width: 113,
    gap: spacing.sm,
  },
  cardArtwork: {
    width: 113,
    height: 113,
  },
  cardTitle: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  emptyText: {
    padding: spacing.xxl,
    textAlign: 'center',
    color: colors.textSecondary,
    fontSize: 15,
  },
});
