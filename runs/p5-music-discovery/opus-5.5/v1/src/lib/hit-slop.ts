import type { Insets } from 'react-native';
import { MIN_TOUCH_TARGET } from '@/theme';

/** Expands a compact control's touch area to at least 44x44 pt. */
export function getHitSlop(width: number, height: number = width): Insets {
  const horizontal = Math.max(0, Math.ceil((MIN_TOUCH_TARGET - width) / 2));
  const vertical = Math.max(0, Math.ceil((MIN_TOUCH_TARGET - height) / 2));

  return {
    top: vertical,
    bottom: vertical,
    left: horizontal,
    right: horizontal,
  };
}
