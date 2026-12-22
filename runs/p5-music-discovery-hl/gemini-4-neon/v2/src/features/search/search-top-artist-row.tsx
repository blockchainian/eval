import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowPillButton } from '@/components/ui/follow-pill-button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { colors, radius, spacing } from '@/theme';
import type { TopArtistSummary } from '@/types/music';

export interface SearchTopArtistRowProps {
  artist: TopArtistSummary;
  isFollowPending: boolean;
  onOpenArtist: (slug: string) => void;
  onToggleFollow: (slug: string) => void;
}

export function SearchTopArtistRow({
  artist,
  isFollowPending,
  onOpenArtist,
  onToggleFollow,
}: SearchTopArtistRowProps) {
  function handleOpenArtist() {
    triggerSelectionHaptic();
    onOpenArtist(artist.slug);
  }

  return (
    <View style={styles.row}>
      <PressableScale
        testID={`top-artist-row-${artist.slug}`}
        accessibilityRole="button"
        accessibilityLabel={`${artist.name}, ${artist.subtitle}`}
        onPress={handleOpenArtist}
        style={styles.artistLink}
        activeScale={0.98}
      >
        <Image
          source={IMAGE_ASSETS[artist.imageKey]}
          style={styles.avatar}
          contentFit="cover"
          accessible={false}
        />

        <View style={styles.textColumn}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {artist.name}
            </Text>

            {artist.verified ? (
              <SymbolView
                name="checkmark.seal.fill"
                tintColor={colors.verifiedBlue}
                size={15}
                accessible={false}
              />
            ) : null}
          </View>

          <Text style={styles.subtitle} numberOfLines={1}>
            {artist.subtitle}
          </Text>
        </View>
      </PressableScale>

      <FollowPillButton
        testID={`search-follow-button-${artist.slug}`}
        artistName={artist.name}
        isFollowing={artist.isFollowing}
        disabled={isFollowPending}
        onToggleFollow={() => {
          onToggleFollow(artist.slug);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingRight: 12,
    gap: spacing.md,
  },
  artistLink: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
  },
  textColumn: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  name: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    flexShrink: 1,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '400',
    color: colors.textSecondary,
  },
});
