import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { FollowButton } from '@/components/music/follow-button';
import { VerifiedBadge } from '@/components/music/verified-badge';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, spacing, typography } from '@/theme';
import type { TopArtistSummary } from '@/types/music';

export interface TopArtistRowProps {
  artist: TopArtistSummary;
  onPress: () => void;
  onToggleFollow: () => void;
}

export function TopArtistRow({ artist, onPress, onToggleFollow }: TopArtistRowProps) {
  return (
    <View style={styles.row}>
      <HapticPressable
        testID="top-artist-row"
        accessibilityRole="button"
        accessibilityLabel={`${artist.name}, ${artist.subtitle}`}
        accessibilityHint="Opens artist profile"
        onPress={onPress}
        style={styles.main}
      >
        <Image
          source={IMAGE_ASSETS[artist.imageKey]}
          style={styles.avatar}
          contentFit="cover"
          accessibilityIgnoresInvertColors
        />
        <View style={styles.text}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {artist.name}
            </Text>
            {artist.verified ? <VerifiedBadge /> : null}
          </View>
          <Text style={styles.subtitle}>{artist.subtitle}</Text>
        </View>
      </HapticPressable>
      <FollowButton
        testID="top-artist-follow"
        artistName={artist.name}
        isFollowing={artist.isFollowing}
        onPress={onToggleFollow}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: layout.rowArtworkSize,
    height: layout.rowArtworkSize,
    borderRadius: layout.rowArtworkSize / 2,
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  name: {
    ...typography.rowTitle,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
