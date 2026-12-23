import { ActionSheetIOS, Alert, Platform } from 'react-native';

export interface NativeActionOption {
  label: string;
  onPress: () => void;
  destructive?: boolean;
}

export function presentNativeActionMenu(
  title: string,
  options: NativeActionOption[],
): void {
  const cancelIndex = options.length;
  const destructiveIndex = options.findIndex((option) => option.destructive);

  if (
    Platform.OS === 'ios' &&
    typeof ActionSheetIOS?.showActionSheetWithOptions === 'function'
  ) {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: [...options.map((option) => option.label), 'Cancel'],
        cancelButtonIndex: cancelIndex,
        destructiveButtonIndex:
          destructiveIndex >= 0 ? destructiveIndex : undefined,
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

  Alert.alert(title, undefined, [
    ...options.map((option) => ({
      text: option.label,
      style: option.destructive
        ? ('destructive' as const)
        : ('default' as const),
      onPress: option.onPress,
    })),
    { text: 'Cancel', style: 'cancel' },
  ]);
}
