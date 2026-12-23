import { selectionAsync } from 'expo-haptics';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { ActionSheetIOS, Pressable, StyleSheet, Text, type PressableProps } from 'react-native';
import { colors } from '@/theme';

export function MusicButton({ onPress, style, ...props }: PressableProps) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={5}
      {...props}
      onPress={(event) => {
        void selectionAsync().catch(() => {});
        onPress?.(event);
      }}
      style={(state) => [typeof style === 'function' ? style(state) : style, state.pressed && styles.pressed]}
    />
  );
}

export function MusicIcon({ name, color = colors.textPrimary, size = 22 }: {
  name: SymbolViewProps['name'];
  color?: string;
  size?: number;
}) {
  return <SymbolView name={name} size={size} tintColor={color} accessible={false} />;
}

export function IconButton({ icon, label, color, size, ...props }: Omit<PressableProps, 'children'> & {
  icon: SymbolViewProps['name'];
  label: string;
  color?: string;
  size?: number;
}) {
  return (
    <MusicButton accessibilityLabel={label} style={styles.iconButton} {...props}>
      <MusicIcon name={icon} size={size} color={color} />
    </MusicButton>
  );
}

export function showMusicMenu(title: string, actions: { label: string; run: () => void }[]) {
  ActionSheetIOS.showActionSheetWithOptions(
    { title, options: [...actions.map(({ label }) => label), 'Cancel'], cancelButtonIndex: actions.length, userInterfaceStyle: 'dark' },
    (index) => actions[index]?.run(),
  );
}

export function RequestError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <MusicButton style={styles.message} onPress={retry} accessibilityLabel="Retry">
      <Text accessibilityLiveRegion="polite" style={styles.messageText}>{message}</Text>
      <Text style={styles.retry}>Try again</Text>
    </MusicButton>
  );
}

const styles = StyleSheet.create({
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.65 },
  message: { padding: 24, alignItems: 'center', gap: 8 },
  messageText: { color: colors.textSecondary, textAlign: 'center' },
  retry: { color: colors.textPrimary, fontWeight: '700' },
});
