import { StyleSheet, Text } from 'react-native';
import { Tappable } from '@/components/ui/tappable';
import { colors, radius, sizes, typography } from '@/theme';

export interface FollowButtonProps {
  artistName: string;
  isFollowing: boolean;
  onPress: () => void;
  testID?: string;
}

export function FollowButton({
  artistName,
  isFollowing,
  onPress,
  testID,
}: FollowButtonProps) {
  return (
    <Tappable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={
        isFollowing ? `Unfollow ${artistName}` : `Follow ${artistName}`
      }
      accessibilityState={{ selected: isFollowing }}
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      onPress={onPress}
      style={styles.base}
    >
      <Text style={styles.label} numberOfLines={1}>
        {isFollowing ? 'Following' : 'Follow'}
      </Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: sizes.pillHeight,
    minWidth: 72,
    paddingHorizontal: 13,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    ...typography.button,
    color: colors.textPrimary,
  },
});
