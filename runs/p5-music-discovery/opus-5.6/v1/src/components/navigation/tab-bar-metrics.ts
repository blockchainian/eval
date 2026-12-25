import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const TAB_BAR_CONTENT_HEIGHT = 52;
export const TAB_BAR_FADE_HEIGHT = 28;

/** Bottom padding that lets scrolling content clear the translucent tab bar. */
export function useTabBarClearance() {
  const { bottom } = useSafeAreaInsets();

  return bottom + TAB_BAR_CONTENT_HEIGHT + TAB_BAR_FADE_HEIGHT;
}
