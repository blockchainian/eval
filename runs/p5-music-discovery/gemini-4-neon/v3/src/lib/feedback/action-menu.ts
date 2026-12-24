import { ActionSheetIOS, Alert, Platform } from 'react-native';

export interface NativeActionOption {
  label: string;
  onPress: () => void;
  destructive?: boolean;
}

export function presentNativeActionMenu(
  title: string,
  options: NativeActionOption[],
  message?: string,
): void {
  if (Platform.OS === 'ios' && typeof ActionSheetIOS?.showActionSheetWithOptions === 'function') {
    const cancelButtonIndex = options.length;
    const destructiveButtonIndex = options.findIndex((option) => option.destructive);

    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        message,
        options: [...options.map((option) => option.label), 'Cancel'],
        cancelButtonIndex,
        destructiveButtonIndex:
          destructiveButtonIndex >= 0 ? destructiveButtonIndex : undefined,
        userInterfaceStyle: 'dark',
      },
      (selectedIndex) => {
        const selectedOption = options[selectedIndex];
        if (selectedOption) {
          selectedOption.onPress();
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
