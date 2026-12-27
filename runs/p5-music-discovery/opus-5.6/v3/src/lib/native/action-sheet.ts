import { ActionSheetIOS } from 'react-native';

export interface SheetAction {
  label: string;
  onSelect: () => void;
}

export interface ActionSheetOptions {
  title: string;
  message?: string;
  actions: SheetAction[];
}

export function showActionSheet({
  title,
  message,
  actions,
}: ActionSheetOptions): void {
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title,
      message,
      options: [...actions.map((action) => action.label), 'Cancel'],
      cancelButtonIndex: actions.length,
      userInterfaceStyle: 'dark',
    },
    (selectedIndex) => actions[selectedIndex]?.onSelect(),
  );
}
