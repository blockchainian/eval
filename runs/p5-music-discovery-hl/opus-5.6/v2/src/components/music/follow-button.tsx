import { StyleSheet, Text } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { useFollowArtist } from '@/hooks/use-follow-artist';
import { colors, radius, spacing, typography } from '@/theme';

interface FollowButtonProps {
  artistSlug: string;
  artistName: string;
  isFollowing: boolean;
}

export function FollowButton({ artistSlug, artistName, isFollowing }: FollowButtonProps) {
  const followArtist = useFollowArtist(artistSlug);

  return (
    <HapticPressable
      accessibilityLabel={`${isFollowing ? 'Unfollow' : 'Follow'} ${artistName}`}
      accessibilityState={{ selected: isFollowing }}
      hitSlop={6}
      onPress={() => followArtist(!isFollowing)}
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
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: colors.outline,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
  },
  label: {
    ...typography.label,
    color: colors.textPrimary,
  },
});
