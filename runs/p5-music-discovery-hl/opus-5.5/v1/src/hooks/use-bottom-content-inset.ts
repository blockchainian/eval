import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { layout, spacing } from '@/theme';

/**
 * Bottom padding that keeps scrollable content clear of the floating tab bar.
 */
export function useBottomContentInset(): number {
  const insets = useSafeAreaInsets();
  return insets.bottom + layout.tabBarHeight + spacing.xxl;
}
