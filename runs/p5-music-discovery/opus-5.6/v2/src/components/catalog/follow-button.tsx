import {
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  type ViewStyle,
} from 'react-native';
import { useToggleArtistFollow } from '@/hooks/use-toggle-artist-follow';
import { colors } from '@/theme';

export interface FollowButtonProps {
  artistSlug: string;
  artistName: string;
  isFollowing: boolean;
  style: StyleProp<ViewStyle>;
}

export function FollowButton({
  artistSlug,
  artistName,
  isFollowing,
  style,
}: FollowButtonProps) {
  const toggleArtistFollow = useToggleArtistFollow();
  const label = isFollowing ? 'Following' : 'Follow';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} ${artistName}`}
      accessibilityState={{ selected: isFollowing }}
      hitSlop={6}
      onPress={() => toggleArtistFollow({ slug: artistSlug, isFollowing })}
      style={({ pressed }) => [
        styles.pill,
        style,
        isFollowing && styles.followingPill,
        pressed && styles.pressed,
      ]}
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.textMuted,
  },
  followingPill: {
    borderColor: colors.textPrimary,
  },
  pressed: {
    opacity: 0.6,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
