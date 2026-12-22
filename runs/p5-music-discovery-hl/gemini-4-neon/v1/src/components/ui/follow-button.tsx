import { StyleSheet, Text } from 'react-native';
import { PressableScale } from '@/components/ui/pressable-scale';
import { colors, radius } from '@/theme';

interface FollowButtonProps {
  isFollowing: boolean;
  onPress: () => void;
  artistName?: string;
  height?: number;
  borderColor?: string;
  disabled?: boolean;
}

export function FollowButton({
  isFollowing,
  onPress,
  artistName,
  height = 34,
  borderColor = colors.borderFollow,
  disabled = false,
}: FollowButtonProps) {
  const label = isFollowing ? 'Following' : 'Follow';
  const a11yLabel = artistName
    ? isFollowing
      ? `Unfollow ${artistName}`
      : `Follow ${artistName}`
    : label;

  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      haptic="selection"
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      accessibilityState={{ selected: isFollowing, disabled }}
      style={[
        styles.button,
        {
          height,
          borderColor: isFollowing ? colors.textPrimary : borderColor,
        },
      ]}
    >
      <Text style={styles.label} maxFontSizeMultiplier={1.3}>
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: 72,
    paddingHorizontal: 15,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  label: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
});
