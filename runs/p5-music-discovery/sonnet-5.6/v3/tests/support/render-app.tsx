import { ActionSheetIOS } from 'react-native';
import { act, renderRouter } from 'expo-router/testing-library';

/** Renders the real app route tree opened at the given URL. */
export function renderApp(initialUrl: string) {
  return renderRouter('./src/app', { initialUrl });
}

/** Records native action sheets so a test can read and choose their options. */
export function captureActionSheets() {
  const actionSheetSpy = jest
    .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    .mockImplementation(() => {});

  return {
    getOptionLabels(): string[] {
      return actionSheetSpy.mock.lastCall?.[0].options ?? [];
    },
    async chooseOption(optionLabel: string) {
      const lastCall = actionSheetSpy.mock.lastCall;
      if (!lastCall) {
        throw new Error('No action sheet was opened.');
      }
      const [{ options }, selectOption] = lastCall;
      await act(async () => selectOption(options.indexOf(optionLabel)));
    },
  };
}
