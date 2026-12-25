import { ActionSheetIOS, Alert } from 'react-native';
import { act } from '@testing-library/react-native';

/** Alerts and action sheets are drawn by iOS, so tests watch the calls instead. */
export function watchAlerts() {
  return jest.spyOn(Alert, 'alert').mockImplementation(() => {});
}

export function watchActionMenus() {
  const showMenu = jest
    .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    .mockImplementation(() => {});

  function readLastMenu() {
    const lastCall = showMenu.mock.lastCall;
    if (!lastCall) {
      throw new Error('No action menu was opened.');
    }

    const [{ options }, selectIndex] = lastCall;
    return { options, selectIndex };
  }

  return {
    readOptions: () => readLastMenu().options,
    choose: async (label: string) => {
      const { options, selectIndex } = readLastMenu();
      const optionIndex = options.indexOf(label);
      if (optionIndex === -1) {
        throw new Error(`Menu has no "${label}" option: ${options.join(', ')}`);
      }

      await act(async () => selectIndex(optionIndex));
    },
  };
}
