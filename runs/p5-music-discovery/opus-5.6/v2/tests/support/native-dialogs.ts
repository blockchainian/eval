import { ActionSheetIOS, Alert } from 'react-native';

export function spyOnAlert() {
  return jest.spyOn(Alert, 'alert').mockImplementation(() => {});
}

/** Answers every native action sheet by choosing the option with this label. */
export function chooseFromActionSheet(optionLabel: string) {
  return jest
    .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    .mockImplementation(({ options }, onSelect) => {
      const optionIndex = options.indexOf(optionLabel);
      if (optionIndex === -1) {
        throw new Error(
          `"${optionLabel}" is not one of: ${options.join(', ')}`,
        );
      }

      onSelect(optionIndex);
    });
}
