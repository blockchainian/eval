import { StyleSheet, Text } from 'react-native';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { useArtistFollow } from '@/hooks/use-artist-follow';
import { colors, radius, spacing } from '@/theme';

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
  const artistFollow = useArtistFollow();
  const followLabel = isFollowing ? 'Following' : 'Follow';

  return (
    <PressableFeedback
      testID="follow-button"
      accessibilityLabel={`${followLabel} ${artistName}`}
      accessibilityState={{ selected: isFollowing, busy: artistFollow.isPending }}
      disabled={artistFollow.isPending}
      hitSlop={6}
      onPress={() => {
        artistFollow.mutate({ artistSlug, isFollowing: !isFollowing });
      }}
      style={styles.button}
    >
      <Text style={styles.label}>{followLabel}</Text>
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 32,
    minWidth: 72,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  label: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
});
