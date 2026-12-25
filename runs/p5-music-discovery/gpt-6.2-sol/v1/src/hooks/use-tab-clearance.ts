import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const TAB_CONTROLS_HEIGHT = 50;
export const TAB_FADE_HEIGHT = 24;

export function useTabClearance() {
  return useSafeAreaInsets().bottom + TAB_CONTROLS_HEIGHT + TAB_FADE_HEIGHT;
}
