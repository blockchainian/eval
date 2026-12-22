import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowButton } from '@/components/music/follow-button';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, spacing, typography } from '@/theme';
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
  const artistDescription = [
    artist.name,
    artist.verified ? 'Verified' : null,
    artist.subtitle,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <View style={styles.row}>
      <FeedbackPressable
        accessibilityLabel={artistDescription}
        accessibilityHint="Opens the artist profile"
        onPress={onOpenArtist}
        style={styles.artistLink}
        testID="top-artist-row"
      >
        <Image
          source={IMAGE_ASSETS[artist.imageKey]}
          style={styles.avatar}
          contentFit="cover"
        />

        <View style={styles.labels}>
          <View style={styles.nameLine}>
            <Text numberOfLines={1} style={styles.name}>
              {artist.name}
            </Text>
            {artist.verified ? (
              <SymbolView
                name="checkmark.seal.fill"
                size={16}
                tintColor={colors.verifiedBlue}
              />
            ) : null}
          </View>
          <Text numberOfLines={1} style={styles.subtitle}>
            {artist.subtitle}
          </Text>
        </View>
      </FeedbackPressable>

      <FollowButton
        artistName={artist.name}
        isFollowing={artist.isFollowing}
        minHeight={35}
        onToggleFollow={onToggleFollow}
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
    paddingHorizontal: layout.screenGutter,
  },
  artistLink: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  labels: {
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
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
