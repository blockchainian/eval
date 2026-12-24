import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const TAB_BAR_CONTENT_HEIGHT = 50;

// The tab bar floats over screen content, so scroll views pad their end by this much.
export function useTabBarHeight() {
  return TAB_BAR_CONTENT_HEIGHT + useSafeAreaInsets().bottom;
}
