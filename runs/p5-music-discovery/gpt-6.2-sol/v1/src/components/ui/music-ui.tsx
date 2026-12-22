import { ActivityIndicator, Pressable, StyleSheet, Text, View, type PressableProps, type TextProps } from 'react-native';
import { Image, type ImageProps } from 'expo-image';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import * as Haptics from 'expo-haptics';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { AssetKey } from '@/types/music';

export function Artwork({ imageKey, ...props }: Omit<ImageProps, 'source'> & { imageKey: AssetKey }) {
  return <Image accessible={false} contentFit="cover" {...props} source={IMAGE_ASSETS[imageKey]} />;
}

export function Icon({ name, size = 22, color = colors.textPrimary }: {
  name: SymbolViewProps['name'];
  size?: number;
  color?: string;
}) {
  return <SymbolView name={name} size={size} tintColor={color} style={{ width: size, height: size }} />;
}

export function Tap({ style, onPress, haptic, ...props }: PressableProps & { haptic?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      onPress={(event) => {
        if (haptic) {
          void Haptics.selectionAsync().catch(() => undefined);
        }
        onPress?.(event);
      }}
      style={(state) => [typeof style === 'function' ? style(state) : style, state.pressed && styles.pressed]}
    />
  );
}

export function IconButton({ label, name, color, size, onPress, selected, disabled }: {
  label: string;
  name: SymbolViewProps['name'];
  color?: string;
  size?: number;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
}) {
  return (
    <Tap haptic accessibilityLabel={label} accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress} style={styles.iconButton}>
      <Icon name={name} size={size} color={color} />
    </Tap>
  );
}

export function Heading({ style, ...props }: TextProps) {
  return <Text accessibilityRole="header" {...props} style={[styles.heading, style]} />;
}

export function Feedback({ loading, message, retry }: { loading?: boolean; message?: string; retry?: () => void }) {
  return (
    <View style={styles.feedback}>
      {loading ? <ActivityIndicator accessibilityLabel="Loading" color={colors.accent} /> : (
        <Text accessibilityRole={retry ? 'alert' : undefined} style={styles.message}>{message}</Text>
      )}
      {retry && (
        <Tap onPress={retry} style={styles.iconButton}>
          <Text style={styles.retry}>Try again</Text>
        </Tap>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  iconButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.66 },
  heading: { color: colors.textPrimary, fontSize: 20, fontWeight: '700' },
  feedback: { alignItems: 'center', padding: 24, gap: 8 },
  message: { color: colors.textSecondary, textAlign: 'center', fontSize: 15 },
  retry: { color: colors.textPrimary, fontWeight: '700', paddingHorizontal: 12 },
});
