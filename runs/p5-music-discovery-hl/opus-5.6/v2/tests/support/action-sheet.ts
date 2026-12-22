import { act } from '@testing-library/react-native';
import { ActionSheetIOS } from 'react-native';

type ShowActionSheet = typeof ActionSheetIOS.showActionSheetWithOptions;

export interface ActionSheetSpy {
  readOptions: () => string[];
  choose: (label: string) => Promise<void>;
}

/** Captures the native action sheet so a test can read and pick its options. */
export function spyOnActionSheet(): ActionSheetSpy {
  const showActionSheet = jest
    .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    .mockImplementation(() => {});

  function readLastCall(): Parameters<ShowActionSheet> {
    const lastCall = showActionSheet.mock.lastCall;
    if (!lastCall) {
      throw new Error('No action sheet was opened.');
    }
    return lastCall;
  }

  return {
    readOptions: () => readLastCall()[0].options,
    choose: async (label) => {
      const [{ options }, selectOption] = readLastCall();
      const optionIndex = options.indexOf(label);
      if (optionIndex === -1) {
        throw new Error(`"${label}" is not in: ${options.join(', ')}`);
      }

      await act(async () => {
        selectOption(optionIndex);
      });
    },
  };
}
