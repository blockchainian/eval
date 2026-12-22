import { StyleSheet, Text } from 'react-native';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { colors, typography } from '@/theme';

export interface FollowButtonProps {
  artistName: string;
  isFollowing: boolean;
  minHeight: number;
  onToggleFollow: () => void;
}

export function FollowButton({
  artistName,
  isFollowing,
  minHeight,
  onToggleFollow,
}: FollowButtonProps) {
  return (
    <FeedbackPressable
      accessibilityLabel={
        isFollowing ? `Following ${artistName}` : `Follow ${artistName}`
      }
      accessibilityState={{ selected: isFollowing }}
      hapticFeedback="impact"
      hitSlop={{ top: 6, bottom: 6 }}
      onPress={onToggleFollow}
      style={[styles.pill, { minHeight }]}
    >
      <Text style={styles.label}>{isFollowing ? 'Following' : 'Follow'}</Text>
    </FeedbackPressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    minWidth: 73,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  label: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
  },
});
