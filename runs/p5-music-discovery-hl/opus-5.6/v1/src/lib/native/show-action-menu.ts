import { ActionSheetIOS } from 'react-native';

const CANCEL_LABEL = 'Cancel';

export interface ActionMenuAction {
  label: string;
  onSelect: () => void;
}

export function showActionMenu(
  title: string,
  actions: ActionMenuAction[],
): void {
  const actionLabels = actions.map((action) => action.label);

  ActionSheetIOS.showActionSheetWithOptions(
    {
      title,
      options: [...actionLabels, CANCEL_LABEL],
      cancelButtonIndex: actions.length,
      userInterfaceStyle: 'dark',
    },
    (selectedIndex) => {
      actions[selectedIndex]?.onSelect();
    },
  );
}
