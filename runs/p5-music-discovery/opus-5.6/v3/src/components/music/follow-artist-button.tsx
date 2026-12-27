import { StyleSheet, Text } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { useFollowArtist } from '@/lib/api/music-queries';
import { colors, radius, spacing, typography } from '@/theme';

export interface FollowArtistButtonProps {
  artistSlug: string;
  artistName: string;
  isFollowing: boolean;
}

export function FollowArtistButton({
  artistSlug,
  artistName,
  isFollowing,
}: FollowArtistButtonProps) {
  const followArtist = useFollowArtist();

  return (
    <HapticPressable
      accessibilityLabel={
        isFollowing ? `Unfollow ${artistName}` : `Follow ${artistName}`
      }
      accessibilityState={{ selected: isFollowing }}
      hitSlop={8}
      onPress={() =>
        followArtist.mutate({ slug: artistSlug, isFollowing: !isFollowing })
      }
      style={styles.button}
    >
      <Text style={styles.label}>{isFollowing ? 'Following' : 'Follow'}</Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 33,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg - 1,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
  },
  label: {
    ...typography.bodyStrong,
    color: colors.textPrimary,
  },
});
