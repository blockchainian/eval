import { ActionSheetIOS } from 'react-native';

export interface MenuAction {
  label: string;
  onSelect: () => void;
}

/** Opens a native iOS action sheet with a trailing Cancel button. */
export function showActionMenu(title: string, actions: MenuAction[]): void {
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title,
      options: [...actions.map((action) => action.label), 'Cancel'],
      cancelButtonIndex: actions.length,
      userInterfaceStyle: 'dark',
    },
    (selectedIndex) => actions[selectedIndex]?.onSelect(),
  );
}
