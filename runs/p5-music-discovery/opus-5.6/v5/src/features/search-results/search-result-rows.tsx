import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { EventRow } from '@/components/music/event-row';
import { FollowButton } from '@/components/music/follow-button';
import { MediaRow } from '@/components/music/media-row';
import { SavedItemButton } from '@/components/music/saved-item-button';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IconButton } from '@/components/ui/icon-button';
import { useSavedItem } from '@/hooks/use-saved-item';
import { showActionMenu } from '@/lib/action-menu';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type {
  FeaturingPlaylistItem,
  FeaturingSection,
  SearchResponse,
  SearchResultItem,
  TopArtistSummary,
} from '@/types/music';

const FEATURING_COVER_SIZE = 113;

/** Highlighted matches shown above the catalog results. */
export function TopResults({ search }: { search: SearchResponse }) {
  const { topArtist, upcomingEvent, featuring } = search;

  return (
    <View>
      {topArtist ? <TopArtistRow artist={topArtist} /> : null}

      {upcomingEvent ? (
        <View style={styles.row}>
          <EventRow event={upcomingEvent} />
        </View>
      ) : null}

      {featuring ? <FeaturingPlaylists featuring={featuring} /> : null}
    </View>
  );
}

export function CatalogResultRow({ result }: { result: SearchResultItem }) {
  const { setItemSaved } = useSavedItem(result.id);

  const showResultMenu = () => {
    showActionMenu(result.title, [
      {
        label: result.isSaved ? 'Remove from Library' : 'Save to Library',
        isDestructive: result.isSaved,
        onSelect: () => setItemSaved(!result.isSaved),
      },
      { label: 'Go to Artist', onSelect: () => openArtist(result.artistSlug) },
    ]);
  };

  return (
    <View style={styles.catalogRow}>
      <MediaRow
        leading={
          <Image
            source={IMAGE_ASSETS[result.imageKey]}
            style={[
              styles.artwork,
              result.type === 'playlist' && styles.playlistArtwork,
              result.type === 'profile' && styles.roundArtwork,
            ]}
          />
        }
        title={result.title}
        subtitle={result.subtitle}
        trailing={
          <View style={styles.resultControls}>
            {result.hasOverflowMenu ? (
              <IconButton
                symbolName="ellipsis"
                symbolSize={17}
                color={colors.textSecondary}
                accessibilityLabel={`More options for ${result.title}`}
                onPress={showResultMenu}
              />
            ) : null}
            <SavedItemButton
              itemId={result.id}
              itemTitle={result.title}
              isSaved={result.isSaved}
            />
          </View>
        }
      />
    </View>
  );
}

function TopArtistRow({ artist }: { artist: TopArtistSummary }) {
  return (
    <View style={[styles.row, styles.artistRow]}>
      <HapticPressable
        testID="top-artist-row"
        accessibilityLabel={
          artist.verified
            ? `${artist.name}, Verified ${artist.subtitle}`
            : `${artist.name}, ${artist.subtitle}`
        }
        onPress={() => openArtist(artist.slug)}
        style={styles.artistLink}
      >
        <MediaRow
          leading={
            <Image
              source={IMAGE_ASSETS[artist.imageKey]}
              style={[styles.artwork, styles.roundArtwork]}
            />
          }
          title={artist.name}
          titleAccessory={
            artist.verified ? (
              <SymbolView
                name="checkmark.seal.fill"
                size={13}
                type="palette"
                colors={[colors.textPrimary, colors.verifiedBlue]}
              />
            ) : null
          }
          subtitle={artist.subtitle}
        />
      </HapticPressable>

      <FollowButton
        artistSlug={artist.slug}
        artistName={artist.name}
        isFollowing={artist.isFollowing}
      />
    </View>
  );
}

function FeaturingPlaylists({ featuring }: { featuring: FeaturingSection }) {
  return (
    <View style={styles.featuring}>
      <Text accessibilityRole="header" style={styles.featuringHeading}>
        {featuring.heading}
      </Text>

      <FlatList
        horizontal
        data={featuring.items}
        keyExtractor={(playlist) => playlist.id}
        renderItem={({ item: playlist }) => (
          <FeaturingPlaylistCard playlist={playlist} />
        )}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.featuringCards}
      />
    </View>
  );
}

function FeaturingPlaylistCard({
  playlist,
}: {
  playlist: FeaturingPlaylistItem;
}) {
  return (
    <View
      accessible
      accessibilityLabel={`${playlist.title}, ${playlist.subtitle}`}
      style={styles.featuringCard}
    >
      <Image
        source={IMAGE_ASSETS[playlist.imageKey]}
        style={styles.featuringCover}
      />
      <Text numberOfLines={2} style={styles.featuringTitle}>
        {playlist.title}
      </Text>
    </View>
  );
}

function openArtist(artistSlug: string): void {
  router.push({
    pathname: '/search/artist/[slug]',
    params: { slug: artistSlug },
  });
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  catalogRow: {
    paddingHorizontal: spacing.lg,
  },
  artistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  artistLink: {
    flex: 1,
  },
  artwork: {
    width: layout.rowArtworkSize,
    height: layout.rowArtworkSize,
  },
  playlistArtwork: {
    borderRadius: radius.xs,
    borderCurve: 'continuous',
  },
  roundArtwork: {
    borderRadius: layout.rowArtworkSize / 2,
  },
  resultControls: {
    flexDirection: 'row',
  },
  featuring: {
    gap: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xl,
  },
  featuringHeading: {
    ...typography.sectionTitle,
    paddingHorizontal: spacing.lg,
    color: colors.textPrimary,
  },
  featuringCards: {
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  featuringCard: {
    width: FEATURING_COVER_SIZE,
    gap: spacing.sm,
  },
  featuringCover: {
    width: FEATURING_COVER_SIZE,
    height: FEATURING_COVER_SIZE,
  },
  featuringTitle: {
    ...typography.captionStrong,
    lineHeight: 18,
    color: colors.textPrimary,
  },
});
