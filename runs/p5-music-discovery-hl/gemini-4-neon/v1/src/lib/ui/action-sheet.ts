import { ActionSheetIOS, Alert, Platform } from 'react-native';

export interface NativeSheetOption {
  label: string;
  onPress: () => void;
  destructive?: boolean;
}

export function presentNativeActionSheet(
  title: string,
  options: NativeSheetOption[],
): void {
  if (Platform.OS === 'ios') {
    const cancelIndex = options.length;
    const destructiveIndex = options.findIndex((opt) => opt.destructive);

    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: [...options.map((opt) => opt.label), 'Cancel'],
        cancelButtonIndex: cancelIndex,
        destructiveButtonIndex:
          destructiveIndex >= 0 ? destructiveIndex : undefined,
        userInterfaceStyle: 'dark',
      },
      (buttonIndex) => {
        const selected = options[buttonIndex];
        if (selected) {
          selected.onPress();
        }
      },
    );
    return;
  }

  Alert.alert(title, undefined, [
    ...options.map((opt) => ({
      text: opt.label,
      style: opt.destructive ? ('destructive' as const) : ('default' as const),
      onPress: opt.onPress,
    })),
    { text: 'Cancel', style: 'cancel' as const },
  ]);
}
