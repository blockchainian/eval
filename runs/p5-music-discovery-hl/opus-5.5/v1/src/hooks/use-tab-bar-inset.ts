import { useContext } from 'react';
import { BottomTabBarHeightContext } from 'expo-router/tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const DEFAULT_TAB_BAR_HEIGHT = 49;

/**
 * Bottom padding that keeps scroll content clear of the translucent tab bar.
 * Falls back to the standard iOS tab bar height outside a tab navigator.
 */
export function useTabBarInset(): number {
  const tabBarHeight = useContext(BottomTabBarHeightContext);
  const insets = useSafeAreaInsets();

  return tabBarHeight ?? insets.bottom + DEFAULT_TAB_BAR_HEIGHT;
}
