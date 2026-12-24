import { StyleSheet, Text } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors } from '@/theme';

export interface FollowButtonProps {
  artistName: string;
  isFollowing: boolean;
  width: number;
  height: number;
  onPress: () => void;
}

export function FollowButton({
  artistName,
  isFollowing,
  width,
  height,
  onPress,
}: FollowButtonProps) {
  const label = isFollowing ? 'Following' : 'Follow';

  return (
    <HapticPressable
      haptic
      accessibilityLabel={`${label} ${artistName}`}
      accessibilityState={{ selected: isFollowing }}
      hitSlop={8}
      onPress={onPress}
      style={[
        styles.pill,
        { minWidth: width, minHeight: height, borderRadius: height / 2 },
        isFollowing && styles.following,
      ]}
    >
      <Text style={styles.label}>{label}</Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderCurve: 'continuous',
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
