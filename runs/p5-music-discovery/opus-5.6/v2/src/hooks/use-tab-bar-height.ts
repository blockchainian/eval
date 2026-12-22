import { useSafeAreaInsets } from 'react-native-safe-area-context';

const TAB_BAR_CONTENT_HEIGHT = 52;

/** Height the floating tab bar covers, including the home indicator. */
export function useTabBarHeight(): number {
  const { bottom } = useSafeAreaInsets();
  return TAB_BAR_CONTENT_HEIGHT + bottom;
}
