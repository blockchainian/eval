import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { Icon } from '@/components/ui/icon';
import { colors } from '@/theme';

const TOUCH_TARGET_SIZE = 44;
const ICON_CENTER_BELOW_SAFE_AREA = 9;

/** Stays in place while the profile scrolls below it. */
export function ArtistBackButton() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/search');
    }
  }

  return (
    <View
      style={[
        styles.overlay,
        { top: insets.top + ICON_CENTER_BELOW_SAFE_AREA - TOUCH_TARGET_SIZE / 2 },
      ]}
    >
      <HapticPressable
        testID="artist-back"
        accessibilityLabel="Back"
        onPress={goBack}
        style={styles.button}
      >
        <Icon name="back" size={20} color={colors.textPrimary} />
      </HapticPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 9,
  },
  button: {
    width: TOUCH_TARGET_SIZE,
    height: TOUCH_TARGET_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
