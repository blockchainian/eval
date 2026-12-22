import { ActionSheetIOS } from 'react-native';
import { act } from '@testing-library/react-native';

/** Stands in for the native action sheet, which cannot be presented in Jest. */
export function observeActionMenus() {
  const presentSheet = jest
    .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    .mockImplementation(() => undefined);

  function readLatestMenu() {
    const latestCall = presentSheet.mock.calls.at(-1);
    if (!latestCall) {
      throw new Error('No action menu has been presented.');
    }
    const [menuOptions, selectOption] = latestCall;
    return { labels: menuOptions.options, selectOption };
  }

  return {
    readLabels: () => readLatestMenu().labels,
    choose: async (label: string) => {
      const { labels, selectOption } = readLatestMenu();
      await act(async () => selectOption(labels.indexOf(label)));
    },
  };
}
