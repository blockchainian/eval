import { useSafeAreaInsets } from 'react-native-safe-area-context';

const TAB_BAR_CONTENT_HEIGHT = 52;

/** Full height of the floating tab bar, including the home-indicator inset. */
export function useTabBarHeight(): number {
  const { bottom } = useSafeAreaInsets();
  return TAB_BAR_CONTENT_HEIGHT + bottom;
}
