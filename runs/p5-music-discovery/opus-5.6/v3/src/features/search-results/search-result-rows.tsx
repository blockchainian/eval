import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { FollowArtistButton } from '@/components/music/follow-artist-button';
import { SaveItemButton } from '@/components/music/save-item-button';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { useSaveItem } from '@/lib/api/music-queries';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { showActionSheet } from '@/lib/native/action-sheet';
import { colors, spacing, typography } from '@/theme';
import type {
  FeaturingPlaylistItem,
  FeaturingSection,
  SearchResultItem,
  TopArtistSummary,
} from '@/types/music';

const ROW_ART_SIZE = 48;
const FEATURING_ART_SIZE = 113.3;

export function TopArtistRow({ artist }: { artist: TopArtistSummary }) {
  const router = useRouter();

  return (
    <View style={styles.row}>
      <HapticPressable
        accessibilityLabel={[
          artist.name,
          artist.verified && 'verified',
          artist.subtitle,
        ]
          .filter(Boolean)
          .join(', ')}
        accessibilityHint="Opens the artist profile"
        onPress={() =>
          router.push({
            pathname: '/search/artist/[slug]',
            params: { slug: artist.slug },
          })
        }
        style={styles.rowContent}
      >
        <Image
          source={IMAGE_ASSETS[artist.imageKey]}
          style={[styles.rowArt, styles.artistAvatar]}
        />

        <View style={styles.rowText}>
          <View style={styles.artistNameLine}>
            <Text numberOfLines={1} style={[styles.rowTitle, styles.artistName]}>
              {artist.name}
            </Text>

            {artist.verified && (
              <SymbolView
                name="checkmark.seal.fill"
                size={12}
                type="palette"
                colors={[colors.textPrimary, colors.verifiedBlue]}
              />
            )}
          </View>

          <Text numberOfLines={1} style={styles.rowSubtitle}>
            {artist.subtitle}
          </Text>
        </View>
      </HapticPressable>

      <FollowArtistButton
        artistSlug={artist.slug}
        artistName={artist.name}
        isFollowing={artist.isFollowing}
      />
    </View>
  );
}

export function FeaturingPlaylistCarousel({
  featuring,
}: {
  featuring: FeaturingSection;
}) {
  return (
    <View style={styles.featuring}>
      <Text accessibilityRole="header" style={styles.featuringHeading}>
        {featuring.heading}
      </Text>

      <FlatList
        horizontal
        data={featuring.items}
        keyExtractor={(playlist) => playlist.id}
        renderItem={({ item }) => <FeaturingPlaylistCard playlist={item} />}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.featuringCards}
      />
    </View>
  );
}

export function SearchResultRow({ result }: { result: SearchResultItem }) {
  return (
    <View style={styles.row}>
      <View
        accessible
        accessibilityLabel={`${result.title}, ${result.subtitle}`}
        style={styles.rowContent}
      >
        <Image
          source={IMAGE_ASSETS[result.imageKey]}
          style={[
            styles.rowArt,
            result.type === 'playlist' && styles.playlistArt,
            result.type === 'profile' && styles.artistAvatar,
          ]}
        />

        <View style={styles.rowText}>
          <Text numberOfLines={1} style={styles.rowTitle}>
            {result.title}
          </Text>

          <Text numberOfLines={1} style={styles.rowSubtitle}>
            {result.subtitle}
          </Text>
        </View>
      </View>

      <View style={styles.rowActions}>
        {result.hasOverflowMenu && <SearchResultMenuButton result={result} />}

        <SaveItemButton
          itemId={result.id}
          itemTitle={result.title}
          isSaved={result.isSaved}
        />
      </View>
    </View>
  );
}

function SearchResultMenuButton({ result }: { result: SearchResultItem }) {
  const router = useRouter();
  const saveItem = useSaveItem();

  function openResultMenu() {
    showActionSheet({
      title: result.title,
      message: result.subtitle,
      actions: [
        {
          label: result.isSaved ? 'Remove from Library' : 'Save to Library',
          onSelect: () =>
            saveItem.mutate({ itemId: result.id, isSaved: !result.isSaved }),
        },
        {
          label: 'Go to Artist',
          onSelect: () =>
            router.push({
              pathname: '/search/artist/[slug]',
              params: { slug: result.artistSlug },
            }),
        },
      ],
    });
  }

  return (
    <HapticPressable
      accessibilityLabel={`More options for ${result.title}`}
      hitSlop={{ top: 14, bottom: 14, left: 16, right: 11 }}
      onPress={openResultMenu}
    >
      <SymbolView name="ellipsis" size={20} tintColor={colors.textSecondary} />
    </HapticPressable>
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
        style={styles.featuringArt}
      />

      <Text numberOfLines={2} style={styles.featuringTitle}>
        {playlist.title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  rowContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rowArt: {
    width: ROW_ART_SIZE,
    height: ROW_ART_SIZE,
  },
  artistAvatar: {
    borderRadius: ROW_ART_SIZE / 2,
  },
  playlistArt: {
    borderRadius: 4,
    borderCurve: 'continuous',
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  rowSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxl,
  },
  artistNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  artistName: {
    flexShrink: 1,
  },
  featuring: {
    gap: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  featuringHeading: {
    ...typography.sectionTitle,
    lineHeight: 24,
    paddingHorizontal: spacing.lg,
    color: colors.textPrimary,
  },
  featuringCards: {
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  featuringCard: {
    width: FEATURING_ART_SIZE,
    gap: spacing.sm,
  },
  featuringArt: {
    width: FEATURING_ART_SIZE,
    height: FEATURING_ART_SIZE,
  },
  featuringTitle: {
    ...typography.bodyStrong,
    letterSpacing: -0.5,
    lineHeight: 18,
    color: colors.textPrimary,
  },
});
