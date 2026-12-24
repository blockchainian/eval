import { StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { PressableScale } from '@/components/ui/pressable-scale';
import { colors, spacing, typography } from '@/theme';

export interface FollowButtonProps {
  artistName: string;
  isFollowing: boolean;
  onToggleFollow: () => void;
  /** Sets the pill's minimum size and corner radius. */
  style: StyleProp<ViewStyle>;
}

export function FollowButton({
  artistName,
  isFollowing,
  onToggleFollow,
  style,
}: FollowButtonProps) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${isFollowing ? 'Following' : 'Follow'} ${artistName}`}
      accessibilityState={{ selected: isFollowing }}
      hitSlop={6}
      onPress={onToggleFollow}
      style={[styles.pill, style]}
    >
      <Text numberOfLines={1} style={styles.label}>
        {isFollowing ? 'Following' : 'Follow'}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderCurve: 'continuous',
  },
  label: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
