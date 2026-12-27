import { StyleSheet, Text } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { useArtistFollowMutation } from '@/hooks/use-music-mutations';
import { colors, radius, spacing, typography } from '@/theme';

export interface FollowButtonProps {
  artistSlug: string;
  artistName: string;
  isFollowing: boolean;
}

export function FollowButton({
  artistSlug,
  artistName,
  isFollowing,
}: FollowButtonProps) {
  const followMutation = useArtistFollowMutation();

  return (
    <HapticPressable
      accessibilityLabel={
        isFollowing ? `Unfollow ${artistName}` : `Follow ${artistName}`
      }
      accessibilityState={{ selected: isFollowing }}
      hitSlop={6}
      onPress={() =>
        followMutation.mutate({ slug: artistSlug, isFollowing: !isFollowing })
      }
      style={styles.button}
    >
      <Text style={styles.label}>{isFollowing ? 'Following' : 'Follow'}</Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 32,
    minWidth: 72,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg - 1,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
  },
  label: {
    ...typography.captionStrong,
    color: colors.textPrimary,
  },
});
