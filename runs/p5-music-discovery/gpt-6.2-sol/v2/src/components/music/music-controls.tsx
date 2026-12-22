import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { selectionAsync } from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { colors } from '@/theme';

export type MusicSymbol = ComponentProps<typeof SymbolView>['name'];
export const playbackGreen = '#1ED860';

export function selectWithHaptics(action: () => void) {
  void selectionAsync().catch(() => {});
  action();
}

export function IconButton({ icon, label, onPress, tint = colors.textPrimary, size = 22, selected, disabled, style, hitSlop = 2 }: {
  icon: MusicSymbol;
  label: string;
  onPress: () => void;
  tint?: string;
  size?: number;
  selected?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  hitSlop?: number;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ selected, disabled }} disabled={disabled}
      hitSlop={hitSlop} onPress={() => selectWithHaptics(onPress)}
      style={({ pressed }) => [styles.iconButton, style, pressed && styles.pressed]}>
      <SymbolView name={icon} size={size} tintColor={tint} />
    </Pressable>
  );
}

export function FollowButton({ following, onPress, disabled, compact }: {
  following: boolean;
  onPress: () => void;
  disabled: boolean;
  compact?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: following, disabled }}
      disabled={disabled} onPress={() => selectWithHaptics(onPress)}
      style={({ pressed }) => [styles.followTarget, pressed && styles.pressed]}>
      <View style={[styles.followOutline, compact && styles.compactFollow]}>
        <Text style={styles.followLabel}>{following ? 'Following' : 'Follow'}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  iconButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.65 },
  followTarget: { minHeight: 44, justifyContent: 'center' },
  followOutline: {
    minWidth: 73, minHeight: 35, borderRadius: 18, borderCurve: 'continuous',
    borderWidth: 1, borderColor: colors.textMuted, justifyContent: 'center', paddingHorizontal: 12,
  },
  compactFollow: { minHeight: 32 },
  followLabel: { color: colors.textPrimary, textAlign: 'center', fontWeight: '700', fontSize: 13 },
});
