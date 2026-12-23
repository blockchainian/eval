import { ActionSheetIOS, Alert } from 'react-native';
import { act } from '@testing-library/react-native';
import { pressButton } from './user-actions';

/** Replaces the native dialogs, which cannot open under Jest. */
export function setUpNativeDialogs(): void {
  beforeEach(() => {
    jest
      .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
      .mockImplementation(() => {});
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });
}

function getLatestActionSheet() {
  const latestCall = jest
    .mocked(ActionSheetIOS.showActionSheetWithOptions)
    .mock.lastCall;
  if (!latestCall) {
    throw new Error('No native action sheet was opened.');
  }

  const [{ options }, selectOption] = latestCall;
  return { options, selectOption };
}

export async function openActionSheet(buttonLabel: string): Promise<string[]> {
  await pressButton(buttonLabel);
  return getLatestActionSheet().options;
}

export async function chooseActionSheetOption(
  buttonLabel: string,
  optionLabel: string,
): Promise<void> {
  const options = await openActionSheet(buttonLabel);
  const optionIndex = options.indexOf(optionLabel);
  if (optionIndex === -1) {
    throw new Error(`"${optionLabel}" is not one of: ${options.join(', ')}`);
  }

  const { selectOption } = getLatestActionSheet();
  await act(async () => {
    selectOption(optionIndex);
  });
}
