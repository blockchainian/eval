import { StyleSheet, Text } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors, radius, spacing, typography } from '@/theme';

export interface FollowButtonProps {
  artistName: string;
  isFollowing: boolean;
  onPress: () => void;
  testID?: string;
}

export function FollowButton({ artistName, isFollowing, onPress, testID }: FollowButtonProps) {
  return (
    <HapticPressable
      testID={testID}
      haptic="impact"
      accessibilityRole="button"
      accessibilityLabel={isFollowing ? `Unfollow ${artistName}` : `Follow ${artistName}`}
      accessibilityState={{ selected: isFollowing }}
      hitSlop={6}
      onPress={onPress}
      style={styles.base}
    >
      <Text style={styles.label}>{isFollowing ? 'Following' : 'Follow'}</Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minWidth: 72,
    height: 32,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    ...typography.bodyStrong,
    fontSize: 14,
    color: colors.textPrimary,
  },
});
