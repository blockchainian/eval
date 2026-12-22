import { ActionSheetIOS } from 'react-native';

export interface ActionMenuOption {
  label: string;
  onSelect: () => void;
}

export function showActionMenu(
  menuTitle: string,
  menuOptions: ActionMenuOption[],
): void {
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title: menuTitle,
      options: [...menuOptions.map((option) => option.label), 'Cancel'],
      cancelButtonIndex: menuOptions.length,
      userInterfaceStyle: 'dark',
    },
    (selectedIndex) => {
      menuOptions[selectedIndex]?.onSelect();
    },
  );
}
