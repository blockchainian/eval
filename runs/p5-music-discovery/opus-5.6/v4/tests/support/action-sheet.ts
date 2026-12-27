import { ActionSheetIOS } from 'react-native';

/** Chooses an option as soon as the native action sheet opens. */
export function chooseActionSheetOption(optionLabel: string): void {
  jest
    .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    .mockImplementationOnce((sheet, onSelect) => {
      const optionIndex = sheet.options.indexOf(optionLabel);
      if (optionIndex === -1) {
        throw new Error(`"${optionLabel}" is not one of: ${sheet.options.join(', ')}`);
      }

      onSelect(optionIndex);
    });
}
