import { StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { BackIcon } from '@/components/ui/icons';
import { colors } from '@/theme';

export function ArtistBackButton() {
  return (
    <HapticPressable accessibilityLabel="Go back" onPress={leaveArtist} style={styles.button}>
      <BackIcon size={21} color={colors.textPrimary} />
    </HapticPressable>
  );
}

function leaveArtist() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/search');
  }
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
