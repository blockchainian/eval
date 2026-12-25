import { Pressable, StyleSheet, Text } from 'react-native';
import { useReducedMotionPreference } from '@/hooks/use-reduced-motion';
import { triggerLightHaptic } from '@/lib/haptics';
import { colors, radius } from '@/theme';

interface FollowPillButtonProps {
  isFollowing: boolean;
  onPress: () => void;
  artistName: string;
  disabled?: boolean;
  testID?: string;
}

export function FollowPillButton({
  isFollowing,
  onPress,
  artistName,
  disabled = false,
  testID,
}: FollowPillButtonProps) {
  const reducedMotion = useReducedMotionPreference();

  function handlePress() {
    triggerLightHaptic();
    onPress();
  }

  const label = isFollowing ? 'Following' : 'Follow';

  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      onPress={handlePress}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      accessibilityRole="button"
      accessibilityLabel={`${label} ${artistName}`}
      accessibilityState={{ selected: isFollowing, disabled }}
      style={({ pressed }) => [
        styles.button,
        isFollowing && styles.buttonFollowing,
        disabled && styles.buttonDisabled,
        pressed && !reducedMotion && styles.buttonPressed,
      ]}
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 32,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  buttonFollowing: {
    borderColor: colors.textPrimary,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.96 }],
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
