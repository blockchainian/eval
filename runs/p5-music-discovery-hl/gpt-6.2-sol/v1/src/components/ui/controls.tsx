import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import * as Haptics from 'expo-haptics';
import { Platform, Pressable, StyleSheet, Text, type PressableProps } from 'react-native';
import { colors } from '@/theme';

export function tapFeedback() {
  if (Platform.OS === 'ios') {
    void Haptics.selectionAsync().catch(() => {});
  }
}

export function Control({ onPress, style, ...props }: PressableProps) {
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      onPress={(event) => {
        tapFeedback();
        onPress?.(event);
      }}
      style={(state) => [
        typeof style === 'function' ? style(state) : style,
        state.pressed && styles.pressed,
      ]}
    />
  );
}

export function Icon({
  name, size = 22, color = colors.textPrimary,
}: { name: SymbolViewProps['name']; size?: number; color?: SymbolViewProps['tintColor'] }) {
  return <SymbolView name={name} size={size} tintColor={color} weight="medium" style={{ width: size, height: size }} />;
}

export function IconButton({
  name, label, size, color, onPress, selected,
}: { name: SymbolViewProps['name']; label: string; size?: number; color?: string; onPress: () => void; selected?: boolean }) {
  return (
    <Control accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress} style={styles.icon}>
      <Icon name={name} size={size} color={color} />
    </Control>
  );
}

export function FollowButton({ following, onPress }: { following: boolean; onPress: () => void }) {
  return (
    <Control
      accessibilityState={{ selected: following }}
      onPress={onPress}
      hitSlop={{ top: 6, bottom: 6, left: 0, right: 0 }}
      style={styles.follow}
    >
      <Text style={styles.followText}>{following ? 'Following' : 'Follow'}</Text>
    </Control>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.65 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  follow: { minHeight: 34, paddingHorizontal: 15, paddingVertical: 6, borderWidth: 1, borderColor: '#818181', borderRadius: 24, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  followText: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
});
