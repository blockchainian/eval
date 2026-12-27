import { ActionSheetIOS } from 'react-native';

export interface ActionMenuOption {
  label: string;
  onSelect: () => void;
}

export function showActionMenu(
  title: string,
  menuOptions: ActionMenuOption[],
): void {
  const optionLabels = menuOptions.map((option) => option.label);

  ActionSheetIOS.showActionSheetWithOptions(
    {
      title,
      options: [...optionLabels, 'Cancel'],
      cancelButtonIndex: menuOptions.length,
      userInterfaceStyle: 'dark',
    },
    (selectedIndex) => {
      // The cancel button sits past the end of menuOptions.
      menuOptions[selectedIndex]?.onSelect();
    },
  );
}
