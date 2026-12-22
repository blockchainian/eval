import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { layout, spacing } from '@/theme';

/** Bottom padding that lets content scroll clear of the translucent tab bar. */
export function useTabBarClearance(): number {
  const { bottom } = useSafeAreaInsets();

  return layout.tabBarHeight + bottom + spacing.xxl;
}
