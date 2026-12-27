import { ActionSheetIOS, Alert, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

export interface NativeActionOption {
  label: string;
  onPress: () => void;
  destructive?: boolean;
}

export function triggerSelectionHaptic(): void {
  if (Platform.OS !== 'ios') {
    return;
  }

  void Haptics.selectionAsync().catch(() => {
    // Ignore haptic failures in unsupported runtimes.
  });
}

export function triggerLightImpactHaptic(): void {
  if (Platform.OS !== 'ios') {
    return;
  }

  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {
    // Ignore haptic failures in unsupported runtimes.
  });
}

export function showNativeActionSheet(
  title: string,
  options: NativeActionOption[],
  message?: string,
): void {
  if (Platform.OS === 'ios' && typeof ActionSheetIOS?.showActionSheetWithOptions === 'function') {
    const labels = [...options.map((option) => option.label), 'Cancel'];
    const cancelButtonIndex = labels.length - 1;
    const destructiveButtonIndex = options.findIndex(
      (option) => option.destructive,
    );

    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        message,
        options: labels,
        cancelButtonIndex,
        destructiveButtonIndex:
          destructiveButtonIndex >= 0 ? destructiveButtonIndex : undefined,
        userInterfaceStyle: 'dark',
      },
      (selectedIndex) => {
        if (selectedIndex >= 0 && selectedIndex < options.length) {
          options[selectedIndex]?.onPress();
        }
      },
    );
    return;
  }

  Alert.alert(title, message, [
    ...options.map((option) => ({
      text: option.label,
      style: option.destructive ? ('destructive' as const) : ('default' as const),
      onPress: option.onPress,
    })),
    { text: 'Cancel', style: 'cancel' },
  ]);
}
