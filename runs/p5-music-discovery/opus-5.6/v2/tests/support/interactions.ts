import { fireEvent, screen } from '@testing-library/react-native';
import { ActionSheetIOS } from 'react-native';

export async function pressButton(accessibilityLabel: string): Promise<void> {
  const button = await screen.findByRole('button', { name: accessibilityLabel });

  await fireEvent.press(button);
}

/** Answers the next native action sheets by tapping the option with this label. */
export function selectActionSheetOption(optionLabel: string) {
  return jest
    .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    .mockImplementation(({ options }, onSelectIndex) => {
      const optionIndex = options.indexOf(optionLabel);

      if (optionIndex === -1) {
        throw new Error(`"${optionLabel}" is not in: ${options.join(', ')}`);
      }

      onSelectIndex(optionIndex);
    });
}
