import { StyleSheet, Text } from 'react-native';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { useSetArtistFollowing } from '@/hooks/use-set-artist-following';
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
  const setArtistFollowing = useSetArtistFollowing(artistSlug);

  return (
    <FeedbackPressable
      testID="follow-button"
      accessibilityLabel={
        isFollowing ? `Following ${artistName}` : `Follow ${artistName}`
      }
      accessibilityState={{ selected: isFollowing }}
      hitSlop={6}
      onPress={() => setArtistFollowing(!isFollowing)}
      style={styles.button}
    >
      <Text style={styles.label}>{isFollowing ? 'Following' : 'Follow'}</Text>
    </FeedbackPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: 72,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 15,
    paddingVertical: spacing.xs,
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
