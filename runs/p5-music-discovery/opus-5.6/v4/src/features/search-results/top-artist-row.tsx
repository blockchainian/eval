import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowButton } from '@/components/music/follow-button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing, typography } from '@/theme';
import type { TopArtistSummary } from '@/types/music';

export interface TopArtistRowProps {
  artist: TopArtistSummary;
  onOpenArtist: () => void;
  onToggleFollow: () => void;
}

export function TopArtistRow({
  artist,
  onOpenArtist,
  onToggleFollow,
}: TopArtistRowProps) {
  const verifiedSuffix = artist.verified ? ', verified' : '';

  return (
    <View style={styles.row}>
      <PressableScale
        testID="top-artist-row"
        accessibilityRole="button"
        accessibilityLabel={`${artist.name}${verifiedSuffix}, ${artist.subtitle}`}
        onPress={onOpenArtist}
        style={styles.artistLink}
      >
        <Image
          source={IMAGE_ASSETS[artist.imageKey]}
          contentFit="cover"
          style={styles.avatar}
        />

        <View style={styles.details}>
          <View style={styles.nameLine}>
            <Text numberOfLines={1} style={styles.name}>
              {artist.name}
            </Text>
            {artist.verified ? (
              <SymbolView
                name="checkmark.seal.fill"
                size={15}
                tintColor={colors.verifiedBlue}
              />
            ) : null}
          </View>
          <Text numberOfLines={1} style={styles.subtitle}>
            {artist.subtitle}
          </Text>
        </View>
      </PressableScale>

      <FollowButton
        artistName={artist.name}
        isFollowing={artist.isFollowing}
        onToggleFollow={onToggleFollow}
        style={styles.followButton}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  artistLink: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  details: {
    flex: 1,
    gap: 2,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  name: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    fontWeight: '400',
    color: colors.textSecondary,
  },
  followButton: {
    minWidth: 73,
    minHeight: 35,
    borderRadius: 18,
  },
});
