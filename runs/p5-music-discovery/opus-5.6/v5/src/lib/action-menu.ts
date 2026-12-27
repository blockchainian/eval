import { ActionSheetIOS } from 'react-native';

export interface MenuAction {
  label: string;
  isDestructive?: boolean;
  onSelect: () => void;
}

export function showActionMenu(title: string, actions: MenuAction[]): void {
  const destructiveButtonIndex = actions.flatMap((action, idx) =>
    action.isDestructive ? [idx] : [],
  );

  ActionSheetIOS.showActionSheetWithOptions(
    {
      title,
      options: [...actions.map((action) => action.label), 'Cancel'],
      cancelButtonIndex: actions.length,
      destructiveButtonIndex,
      userInterfaceStyle: 'dark',
    },
    (selectedIdx) => actions[selectedIdx]?.onSelect(),
  );
}
