import { useContext } from 'react';
import { BottomTabBarHeightContext } from 'expo-router/tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing } from '@/theme';

const TAB_BAR_CONTENT_HEIGHT = 49;

/** Bottom padding that keeps scroll content clear of the floating tab bar. */
export function useTabBarClearance(): number {
  const tabBarHeight = useContext(BottomTabBarHeightContext);
  const insets = useSafeAreaInsets();

  return (tabBarHeight ?? TAB_BAR_CONTENT_HEIGHT + insets.bottom) + spacing.xl;
}
