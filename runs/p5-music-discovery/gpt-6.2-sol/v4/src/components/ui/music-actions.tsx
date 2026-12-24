import { selectionAsync } from 'expo-haptics';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors } from '@/theme';

interface MusicActionProps {
  onPress: () => void;
  disabled?: boolean;
}

interface IconButtonProps extends MusicActionProps {
  name: SFSymbol;
  label: string;
  color?: string;
  selected?: boolean;
  size?: number;
  testID?: string;
}

export function IconButton({
  name,
  label,
  onPress,
  disabled,
  selected,
  color = colors.textSecondary,
  size = 22,
  testID,
}: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
      testID={testID}
    >
      <SymbolView name={name} tintColor={color} size={size} />
    </Pressable>
  );
}

export function FollowButton({
  isFollowing,
  onPress,
  disabled,
}: MusicActionProps & { isFollowing: boolean }) {
  const label = isFollowing ? 'Following' : 'Follow';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected: isFollowing }}
      disabled={disabled}
      hitSlop={{ top: 5, bottom: 5 }}
      onPress={() => {
        void selectionAsync().catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [styles.followButton, pressed && styles.pressed]}
    >
      <Text style={styles.followLabel}>{label}</Text>
    </Pressable>
  );
}

export function SaveButton({
  title,
  isSaved,
  onPress,
  disabled,
}: MusicActionProps & { title: string; isSaved: boolean }) {
  return (
    <IconButton
      name={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
      label={isSaved ? `Remove ${title} from saved items` : `Save ${title}`}
      color={isSaved ? colors.accent : colors.textSecondary}
      selected={isSaved}
      disabled={disabled}
      onPress={() => {
        void selectionAsync().catch(() => {});
        onPress();
      }}
    />
  );
}

const styles = StyleSheet.create({
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followButton: {
    minWidth: 73,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 18,
    borderCurve: 'continuous',
  },
  followLabel: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: { opacity: 0.65 },
});
