import { Pressable, StyleSheet, Text } from 'react-native';
import { triggerImpactHaptic } from '@/lib/haptics';
import { colors } from '@/theme';

export interface FollowPillButtonProps {
  isFollowing: boolean;
  onPress: () => void;
  artistName?: string;
  size?: 'default' | 'compact';
  disabled?: boolean;
  testID?: string;
}

export function FollowPillButton({
  isFollowing,
  onPress,
  artistName,
  size = 'default',
  disabled = false,
  testID,
}: FollowPillButtonProps) {
  const label = isFollowing ? 'Following' : 'Follow';
  const accessibilityLabel = artistName
    ? `${label} ${artistName}`
    : label;

  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: isFollowing, disabled }}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      onPress={() => {
        triggerImpactHaptic();
        onPress();
      }}
      style={({ pressed }) => [
        styles.base,
        size === 'compact' ? styles.compact : styles.defaultSize,
        isFollowing ? styles.following : styles.notFollowing,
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
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  defaultSize: {
    minWidth: 73,
    minHeight: 35,
  },
  compact: {
    minWidth: 72,
    minHeight: 32,
  },
  notFollowing: {
    backgroundColor: 'transparent',
    borderColor: colors.borderStrong,
  },
  following: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: colors.textPrimary,
  },
  pressed: {
    opacity: 0.72,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
