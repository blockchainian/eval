import { useSafeAreaInsets } from 'react-native-safe-area-context';

const TAB_BAR_CONTENT_HEIGHT = 50;

/** Height of the translucent tab bar that overlays the bottom of every tab. */
export function useTabBarHeight(): number {
  const { bottom } = useSafeAreaInsets();
  return TAB_BAR_CONTENT_HEIGHT + bottom;
}
