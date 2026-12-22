import { use } from 'react';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';

/** Space the translucent tab bar covers; zero when rendered outside the tabs. */
export function useTabBarInset(): number {
  return use(BottomTabBarHeightContext) ?? 0;
}
