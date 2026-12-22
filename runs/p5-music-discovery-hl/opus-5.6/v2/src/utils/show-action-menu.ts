import { ActionSheetIOS } from 'react-native';

interface ActionMenuItem {
  label: string;
  onSelect: () => void;
}

/** Opens the native iOS action sheet with a trailing Cancel button. */
export function showActionMenu(title: string, menuItems: ActionMenuItem[]): void {
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title,
      options: [...menuItems.map((menuItem) => menuItem.label), 'Cancel'],
      cancelButtonIndex: menuItems.length,
      userInterfaceStyle: 'dark',
    },
    (selectedIndex) => menuItems[selectedIndex]?.onSelect(),
  );
}
