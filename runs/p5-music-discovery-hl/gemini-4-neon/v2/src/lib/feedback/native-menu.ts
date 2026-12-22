import { ActionSheetIOS, Alert, Platform } from 'react-native';

export interface NativeMenuAction {
  label: string;
  onSelect: () => void;
}

export function presentNativeActionMenu(
  title: string,
  actions: NativeMenuAction[],
): void {
  if (Platform.OS === 'ios') {
    const optionLabels = [...actions.map((action) => action.label), 'Cancel'];
    const cancelButtonIndex = optionLabels.length - 1;

    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: optionLabels,
        cancelButtonIndex,
        userInterfaceStyle: 'dark',
      },
      (selectedIndex) => {
        const selectedAction = actions[selectedIndex];
        if (selectedAction) {
          selectedAction.onSelect();
        }
      },
    );
    return;
  }

  Alert.alert(
    title,
    undefined,
    [
      ...actions.map((action) => ({
        text: action.label,
        onPress: action.onSelect,
      })),
      { text: 'Cancel', style: 'cancel' as const },
    ],
  );
}

export function presentInfoAlert(title: string, message: string): void {
  Alert.alert(title, message, [{ text: 'OK' }]);
}
