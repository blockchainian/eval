import { ActionSheetIOS, Alert, Platform } from 'react-native';

export interface ActionMenuOption {
  label: string;
  onSelect: () => void;
  destructive?: boolean;
}

export interface ActionMenuConfig {
  title?: string;
  options: ActionMenuOption[];
}

export const ACTION_MENU_CANCEL_LABEL = 'Cancel';

/**
 * Opens a native action sheet (iOS) or alert (other platforms) listing the options plus Cancel.
 */
export function showActionMenu({ title, options }: ActionMenuConfig): void {
  if (Platform.OS === 'ios') {
    const destructiveIndex = options.findIndex((option) => option.destructive);
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: [...options.map((option) => option.label), ACTION_MENU_CANCEL_LABEL],
        cancelButtonIndex: options.length,
        destructiveButtonIndex: destructiveIndex >= 0 ? destructiveIndex : undefined,
        userInterfaceStyle: 'dark',
      },
      (selectedIndex) => {
        options[selectedIndex]?.onSelect();
      },
    );
    return;
  }

  Alert.alert(title ?? '', undefined, [
    ...options.map((option) => ({
      text: option.label,
      onPress: option.onSelect,
      style: option.destructive ? ('destructive' as const) : ('default' as const),
    })),
    { text: ACTION_MENU_CANCEL_LABEL, style: 'cancel' as const },
  ]);
}
