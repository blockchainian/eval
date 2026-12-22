import { ActionSheetIOS, Alert, Platform } from 'react-native';

export interface NativeSheetOption {
  label: string;
  destructive?: boolean;
  onPress: () => void;
}

export function presentActionMenu(
  title: string,
  options: NativeSheetOption[],
  message?: string,
): void {
  if (Platform.OS === 'ios') {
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
        const chosen = options[selectedIndex];
        if (chosen) {
          chosen.onPress();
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
