import { ActionSheetIOS } from 'react-native';

export interface ActionMenuItem {
  label: string;
  onSelect: () => void;
}

/** Opens the native iOS action sheet with a trailing Cancel button. */
export function showActionMenu(
  menuTitle: string,
  menuItems: ActionMenuItem[],
): void {
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title: menuTitle,
      options: [...menuItems.map((menuItem) => menuItem.label), 'Cancel'],
      cancelButtonIndex: menuItems.length,
      userInterfaceStyle: 'dark',
    },
    (selectedIndex) => {
      menuItems[selectedIndex]?.onSelect();
    },
  );
}
