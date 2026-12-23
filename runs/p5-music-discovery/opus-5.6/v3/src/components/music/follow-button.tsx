import { StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { useArtistFollow } from '@/hooks/use-artist-follow';
import { colors } from '@/theme';

interface FollowButtonProps {
  artistName: string;
  artistSlug: string;
  isFollowing: boolean;
  style?: StyleProp<ViewStyle>;
}

export function FollowButton({
  artistName,
  artistSlug,
  isFollowing,
  style,
}: FollowButtonProps) {
  const { setArtistFollowing } = useArtistFollow();
  const followLabel = isFollowing ? 'Following' : 'Follow';

  return (
    <PressableFeedback
      accessibilityLabel={`${followLabel} ${artistName}`}
      accessibilityState={{ selected: isFollowing }}
      haptic="impact"
      hitSlop={6}
      onPress={() => {
        setArtistFollowing({ slug: artistSlug, following: !isFollowing });
      }}
      style={[styles.pill, style]}
    >
      <Text numberOfLines={1} style={styles.label}>
        {followLabel}
      </Text>
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  pill: {
    minWidth: 73,
    minHeight: 35,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 11,
    borderRadius: 18,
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
