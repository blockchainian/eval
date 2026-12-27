import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { layout } from '@/theme';

/** Height that the translucent tab bar covers at the bottom of a screen. */
export function useTabBarInset(): number {
  const { bottom } = useSafeAreaInsets();
  return bottom + layout.tabBarHeight;
}
