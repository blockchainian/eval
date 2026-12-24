import { use } from 'react';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';

/** Space the translucent tab bar covers; 0 for a screen outside the tabs. */
export function useTabBarInset(): number {
  return use(BottomTabBarHeightContext) ?? 0;
}
