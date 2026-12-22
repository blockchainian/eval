import { useContext } from 'react';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing } from '@/theme';

/**
 * Bottom padding that lets scroll content clear the translucent tab bar.
 * The home indicator inset is excluded because scroll views add it themselves
 * through `contentInsetAdjustmentBehavior="automatic"`.
 */
export function useTabBarInset(): number {
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  const { bottom } = useSafeAreaInsets();

  return Math.max(tabBarHeight - bottom, 0) + spacing.xxl;
}
