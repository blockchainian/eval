import { StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors } from '@/theme';

export function ArtistBackButton() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  function goBack() {
    // A deep link opens the profile with no history to pop.
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/search');
    }
  }

  return (
    <HapticPressable
      accessibilityLabel="Back"
      onPress={goBack}
      style={[styles.button, { top: insets.top }]}
    >
      <SymbolView name="chevron.left" tintColor={colors.textPrimary} size={24} weight="semibold" />
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    left: 8,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
