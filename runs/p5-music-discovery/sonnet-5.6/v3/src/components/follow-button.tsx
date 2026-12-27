import { StyleSheet, Text } from 'react-native';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { useFollowArtist } from '@/hooks/use-follow-artist';
import { colors, radius } from '@/theme';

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
  const followArtist = useFollowArtist();
  const followLabel = isFollowing ? 'Following' : 'Follow';

  return (
    <FeedbackPressable
      testID="follow-button"
      accessibilityLabel={`${followLabel} ${artistName}`}
      accessibilityState={{ selected: isFollowing, busy: followArtist.isPending }}
      disabled={followArtist.isPending}
      hitSlop={6}
      onPress={() =>
        followArtist.mutate({ slug: artistSlug, following: !isFollowing })
      }
      style={[styles.button, isFollowing && styles.followingButton]}
    >
      <Text style={styles.label}>{followLabel}</Text>
    </FeedbackPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: 72,
    minHeight: 32,
    paddingHorizontal: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  followingButton: {
    borderColor: colors.textPrimary,
  },
  label: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
});
