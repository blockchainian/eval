import { StyleSheet, Text } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { useFollowArtist } from '@/hooks/use-follow-artist';
import { colors, radius } from '@/theme';

export interface FollowButtonProps {
  artistSlug: string;
  artistName: string;
  isFollowing: boolean;
}

export function FollowButton({ artistSlug, artistName, isFollowing }: FollowButtonProps) {
  const followArtist = useFollowArtist(artistSlug);
  const followLabel = isFollowing ? 'Following' : 'Follow';

  return (
    <HapticPressable
      accessibilityLabel={`${followLabel} ${artistName}`}
      accessibilityState={{ selected: isFollowing, busy: followArtist.isPending }}
      disabled={followArtist.isPending}
      hitSlop={6}
      onPress={() => followArtist.mutate(!isFollowing)}
      style={[styles.button, isFollowing && styles.following]}
    >
      <Text style={styles.label}>{followLabel}</Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: 72,
    minHeight: 33,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  following: {
    borderColor: colors.textPrimary,
  },
  label: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
});
