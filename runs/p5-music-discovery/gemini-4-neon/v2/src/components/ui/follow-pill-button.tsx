import { Pressable, StyleSheet, Text } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { triggerLightImpactHaptic } from '@/hooks/use-haptic-feedback';
import { colors, radius, typography } from '@/theme';

export interface FollowPillButtonProps {
  isFollowing: boolean;
  artistName: string;
  onPress: () => void;
  size?: 'default' | 'compact';
  disabled?: boolean;
  testID?: string;
}

export function FollowPillButton({
  isFollowing,
  artistName,
  onPress,
  size = 'default',
  disabled = false,
  testID,
}: FollowPillButtonProps) {
  const reducedMotion = useReducedMotion();
  const label = isFollowing ? 'Following' : 'Follow';
  const accessibilityLabel = isFollowing
    ? `Following ${artistName}`
    : `Follow ${artistName}`;

  const handlePress = () => {
    triggerLightImpactHaptic();
    onPress();
  };

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: isFollowing, disabled }}
      disabled={disabled}
      hitSlop={size === 'compact' ? { top: 6, bottom: 6, left: 6, right: 6 } : { top: 5, bottom: 5, left: 4, right: 4 }}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.base,
        size === 'compact' ? styles.compact : styles.defaultSize,
        isFollowing ? styles.following : styles.notFollowing,
        pressed && styles.pressed,
        pressed && !reducedMotion && styles.pressedScale,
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
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderCurve: 'continuous',
    backgroundColor: 'transparent',
  },
  defaultSize: {
    minWidth: 73,
    minHeight: 35,
    paddingHorizontal: 14,
    borderRadius: radius.followPill,
  },
  compact: {
    minWidth: 72,
    minHeight: 32,
    paddingHorizontal: 14,
    borderRadius: radius.chip,
  },
  notFollowing: {
    borderColor: colors.borderStrong,
  },
  following: {
    borderColor: colors.textPrimary,
  },
  pressed: {
    opacity: 0.72,
  },
  pressedScale: {
    transform: [{ scale: 0.96 }],
  },
  label: {
    ...typography.label,
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
