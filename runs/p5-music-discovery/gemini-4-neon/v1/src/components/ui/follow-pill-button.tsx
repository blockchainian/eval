import { Pressable, StyleSheet, Text } from 'react-native';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { colors, typography } from '@/theme';

export interface FollowPillButtonProps {
  isFollowing: boolean;
  artistName: string;
  compact?: boolean;
  disabled?: boolean;
  onPress: () => void;
  testID?: string;
}

export function FollowPillButton({
  isFollowing,
  artistName,
  compact = false,
  disabled = false,
  onPress,
  testID,
}: FollowPillButtonProps) {
  const label = isFollowing ? 'Following' : 'Follow';

  const handlePress = () => {
    triggerSelectionHaptic();
    onPress();
  };

  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={
        isFollowing ? `Following ${artistName}` : `Follow ${artistName}`
      }
      accessibilityState={{ selected: isFollowing, disabled }}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.button,
        compact ? styles.compact : styles.regular,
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
  button: {
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  regular: {
    minWidth: 73,
    height: 35,
  },
  compact: {
    minWidth: 72,
    height: 32,
  },
  following: {
    borderColor: colors.textPrimary,
  },
  pressed: {
    opacity: 0.72,
  },
  label: {
    ...typography.label,
    fontSize: 13,
    color: colors.textPrimary,
  },
});
