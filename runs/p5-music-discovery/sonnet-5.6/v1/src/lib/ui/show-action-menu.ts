import { ActionSheetIOS } from 'react-native';

export interface ActionMenuOption {
  label: string;
  onSelect: () => void;
}

/** Opens a native iOS action sheet with a trailing Cancel button. */
export function showActionMenu(title: string, options: ActionMenuOption[]) {
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title,
      options: [...options.map((option) => option.label), 'Cancel'],
      cancelButtonIndex: options.length,
      userInterfaceStyle: 'dark',
    },
    (selectedIndex) => {
      options[selectedIndex]?.onSelect();
    },
  );
}
