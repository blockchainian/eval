import { ActionSheetIOS } from 'react-native';

export interface NativeMenuAction {
  label: string;
  destructive?: boolean;
  onSelect: () => void;
}

export function showNativeActionMenu(
  title: string,
  actions: NativeMenuAction[],
): void {
  const destructiveButtonIndex = actions.flatMap((action, index) =>
    action.destructive ? [index] : [],
  );

  ActionSheetIOS.showActionSheetWithOptions(
    {
      title,
      options: [...actions.map((action) => action.label), 'Cancel'],
      cancelButtonIndex: actions.length,
      destructiveButtonIndex,
      userInterfaceStyle: 'dark',
    },
    (selectedIndex) => {
      actions[selectedIndex]?.onSelect();
    },
  );
}
