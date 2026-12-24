import { ActionSheetIOS } from 'react-native';

export interface ActionMenuItem {
  label: string;
  onSelect: () => void;
}

export function showActionMenu(title: string, items: ActionMenuItem[]) {
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title,
      options: [...items.map((item) => item.label), 'Cancel'],
      cancelButtonIndex: items.length,
      userInterfaceStyle: 'dark',
    },
    (selectedIndex) => items[selectedIndex]?.onSelect(),
  );
}
