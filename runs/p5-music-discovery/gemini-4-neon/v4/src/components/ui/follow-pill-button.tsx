import { Pressable, StyleSheet, Text } from 'react-native';
import { triggerImpactHaptic } from '@/lib/feedback/haptics';
import { colors, radius } from '@/theme';

export interface FollowPillButtonProps {
  isFollowing: boolean;
  artistName: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}

export function FollowPillButton({
  isFollowing,
  artistName,
  onPress,
  disabled = false,
  testID,
}: FollowPillButtonProps) {
  const label = isFollowing ? 'Following' : 'Follow';

  const handlePress = () => {
    triggerImpactHaptic();
    onPress();
  };

  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      onPress={handlePress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={
        isFollowing ? `Unfollow ${artistName}` : `Follow ${artistName}`
      }
      accessibilityState={{ selected: isFollowing, disabled }}
      style={({ pressed }) => [
        styles.pill,
        isFollowing && styles.pillFollowing,
        pressed && styles.pillPressed,
      ]}
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: 32,
    minWidth: 72,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillFollowing: {
    borderColor: colors.textPrimary,
  },
  pillPressed: {
    opacity: 0.72,
    backgroundColor: colors.surfacePressed,
  },
  label: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
});
