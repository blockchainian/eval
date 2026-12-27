import { Image } from 'expo-image';
import { colors } from '@/theme';

const ICON_SIZE = 24;

const TAB_ICON_SHAPES = {
  home: '<path d="M12 2.4 21.1 7.6V21.5H14.9V15.4H9.1V21.5H2.9V7.6Z"/>',
  search:
    '<circle cx="10.7" cy="10.7" r="8.9"/><path d="M17.2 17.2 21.6 21.6"/>',
  library: '<path d="M2.6 2V22M8.9 2V22M14.6 2.8V21.2H21.2V6.6Z"/>',
  create: '<path d="M12 1.2V22.8M1.2 12H22.8"/>',
} as const;

const FOCUSED_SEARCH_LENS =
  '<circle cx="10.7" cy="10.7" r="4.9" fill="currentColor" stroke="none"/>';

export interface TabIconProps {
  name: keyof typeof TAB_ICON_SHAPES;
  isFocused: boolean;
}

/** Tab bar glyph drawn as SVG because SF Symbols has no matching silhouettes. */
export function TabIcon({ name, isFocused }: TabIconProps) {
  const color = isFocused ? colors.textPrimary : colors.textSecondary;
  const lens = name === 'search' && isFocused ? FOCUSED_SEARCH_LENS : '';
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${ICON_SIZE}" height="${ICON_SIZE}" ` +
    `fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="butt">` +
    `${TAB_ICON_SHAPES[name]}${lens}</svg>`;
  const uri = `data:image/svg+xml;utf8,${encodeURIComponent(
    svg.replaceAll('currentColor', color),
  )}`;

  return (
    <Image
      accessible={false}
      source={{ uri }}
      style={{ width: ICON_SIZE, height: ICON_SIZE }}
    />
  );
}
