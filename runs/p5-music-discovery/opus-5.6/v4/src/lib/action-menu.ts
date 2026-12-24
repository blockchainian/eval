import { ActionSheetIOS } from 'react-native';

export interface ActionMenuItem {
  label: string;
  onSelect: () => void;
}

export function showActionMenu(title: string, menuItems: ActionMenuItem[]) {
  const cancelButtonIndex = menuItems.length;

  ActionSheetIOS.showActionSheetWithOptions(
    {
      title,
      options: [...menuItems.map((menuItem) => menuItem.label), 'Cancel'],
      cancelButtonIndex,
      userInterfaceStyle: 'dark',
    },
    (selectedIndex) => {
      menuItems[selectedIndex]?.onSelect();
    },
  );
}
