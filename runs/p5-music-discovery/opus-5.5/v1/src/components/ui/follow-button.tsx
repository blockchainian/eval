import { Pressable, StyleSheet, Text } from 'react-native';
import { getHitSlop } from '@/lib/hit-slop';
import { colors, spacing } from '@/theme';

const SIZES = {
  regular: { minWidth: 73, height: 35, borderRadius: 18 },
  compact: { minWidth: 72, height: 32, borderRadius: 16 },
} as const;

export interface FollowButtonProps {
  isFollowing: boolean;
  artistName: string;
  onPress: () => void;
  size?: keyof typeof SIZES;
  testID?: string;
}

/** Outlined Follow / Following pill. */
export function FollowButton({
  isFollowing,
  artistName,
  onPress,
  size = 'regular',
  testID,
}: FollowButtonProps) {
  const dimensions = SIZES[size];
  const label = isFollowing ? 'Following' : 'Follow';

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={
        isFollowing ? `Unfollows ${artistName}` : `Follows ${artistName}`
      }
      accessibilityState={{ selected: isFollowing }}
      hitSlop={getHitSlop(dimensions.minWidth, dimensions.height)}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        dimensions,
        isFollowing && styles.following,
        pressed && styles.pressed,
      ]}
    >
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  following: {
    borderColor: colors.textPrimary,
  },
  pressed: {
    opacity: 0.7,
    transform: [{ scale: 0.97 }],
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
