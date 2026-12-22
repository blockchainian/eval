import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowButton } from '@/components/catalog/follow-button';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { TopArtistSummary } from '@/types/music';

export interface TopArtistRowProps {
  artist: TopArtistSummary;
  onPress: () => void;
}

export function TopArtistRow({ artist, onPress }: TopArtistRowProps) {
  return (
    <View style={styles.row}>
      <FeedbackPressable
        testID="top-artist-row"
        accessibilityLabel={[
          artist.name,
          artist.verified ? 'Verified' : null,
          artist.subtitle,
        ]
          .filter(Boolean)
          .join(', ')}
        onPress={onPress}
        style={styles.artistLink}
      >
        <Image
          accessible={false}
          source={IMAGE_ASSETS[artist.imageKey]}
          contentFit="cover"
          style={styles.avatar}
        />

        <View style={styles.text}>
          <View style={styles.nameLine}>
            <Text numberOfLines={1} style={styles.name}>
              {artist.name}
            </Text>
            {artist.verified ? (
              <SymbolView
                name="checkmark.seal.fill"
                type="palette"
                colors={[colors.textPrimary, colors.verifiedBlue]}
                size={13}
              />
            ) : null}
          </View>
          <Text numberOfLines={1} style={styles.subtitle}>
            {artist.subtitle}
          </Text>
        </View>
      </FeedbackPressable>

      <FollowButton
        artistSlug={artist.slug}
        artistName={artist.name}
        isFollowing={artist.isFollowing}
      />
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
  artistLink: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  name: {
    ...typography.body,
    flexShrink: 1,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
