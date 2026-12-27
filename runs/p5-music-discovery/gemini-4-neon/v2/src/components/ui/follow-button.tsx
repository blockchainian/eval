import { Pressable, StyleSheet, Text } from 'react-native';
import { triggerSelectionHaptic } from '@/lib/ui/native-actions';
import { colors, radius } from '@/theme';

export interface FollowButtonProps {
  isFollowing: boolean;
  artistName: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}

export function FollowButton({
  isFollowing,
  artistName,
  onPress,
  disabled = false,
  testID,
}: FollowButtonProps) {
  const label = isFollowing ? 'Following' : 'Follow';

  const handlePress = () => {
    triggerSelectionHaptic();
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
        styles.button,
        isFollowing && styles.buttonFollowing,
        pressed && styles.buttonPressed,
      ]}
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 32,
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonFollowing: {
    borderColor: colors.textPrimary,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  buttonPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.97 }],
  },
  label: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
});
