import { StyleSheet, Text } from 'react-native';
import { PressableScale } from '@/components/ui/pressable-scale';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { colors, radius, spacing } from '@/theme';

export interface FollowPillButtonProps {
  artistName: string;
  isFollowing: boolean;
  disabled?: boolean;
  onToggleFollow: () => void;
  testID?: string;
}

export function FollowPillButton({
  artistName,
  isFollowing,
  disabled = false,
  onToggleFollow,
  testID,
}: FollowPillButtonProps) {
  const buttonLabel = isFollowing ? 'Following' : 'Follow';

  function handlePress() {
    triggerSelectionHaptic();
    onToggleFollow();
  }

  return (
    <PressableScale
      testID={testID}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`${buttonLabel} ${artistName}`}
      accessibilityState={{ selected: isFollowing, disabled }}
      onPress={handlePress}
      style={[styles.button, isFollowing && styles.followingButton]}
    >
      <Text style={styles.label}>{buttonLabel}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 32,
    paddingHorizontal: spacing.lg,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followingButton: {
    borderColor: colors.textPrimary,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
