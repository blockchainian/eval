import { ActionSheetIOS, Alert, Platform } from 'react-native';

export interface MenuAction {
  label: string;
  onSelect: () => void;
  destructive?: boolean;
}

const CANCEL_LABEL = 'Cancel';

/** Opens a native action sheet (iOS) or alert menu with a trailing Cancel. */
export function showActionMenu(title: string, actions: MenuAction[]): void {
  if (Platform.OS === 'ios') {
    const destructiveIndex = actions.findIndex((action) => action.destructive);

    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: [...actions.map((action) => action.label), CANCEL_LABEL],
        cancelButtonIndex: actions.length,
        destructiveButtonIndex: destructiveIndex >= 0 ? destructiveIndex : undefined,
        userInterfaceStyle: 'dark',
      },
      (index) => {
        actions[index]?.onSelect();
      },
    );
    return;
  }

  Alert.alert(title, undefined, [
    ...actions.map((action) => ({
      text: action.label,
      onPress: action.onSelect,
      style: action.destructive ? ('destructive' as const) : ('default' as const),
    })),
    { text: CANCEL_LABEL, style: 'cancel' as const },
  ]);
}
