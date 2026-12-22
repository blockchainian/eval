import { Image } from 'expo-image';

/**
 * Vector glyphs drawn on a 24x24 grid. `currentColor` is replaced by the
 * requested color, so a glyph can mix the tint with fixed colors.
 */
const STROKE = 'fill="none" stroke="currentColor"';

const ICON_GLYPHS = {
  home: `<path ${STROKE} stroke-width="2" stroke-linejoin="round" d="M2.2 8.6 12 2l9.8 6.6V22H15v-6.5H9V22H2.2z"/>`,
  library: `<path ${STROKE} stroke-width="2" stroke-linecap="round" d="M2 2v20M8.5 2v20"/><path ${STROKE} stroke-width="2" stroke-linejoin="round" d="M15 2.4 22 6.4V22h-7z"/>`,
  create: `<path ${STROKE} stroke-width="2" stroke-linecap="round" d="M12 1v22M1 12h22"/>`,
  'search-active': `<circle ${STROKE} stroke-width="2.2" cx="10.6" cy="10.6" r="9"/><circle fill="currentColor" cx="10.6" cy="10.6" r="5.4"/><path ${STROKE} stroke-width="2.6" stroke-linecap="round" d="m17.4 17.4 5 5"/>`,
  search: `<circle ${STROKE} stroke-width="2" cx="10.5" cy="10.5" r="9"/><path ${STROKE} stroke-width="2.2" stroke-linecap="round" d="m17 17 5.6 5.6"/>`,
  camera: `<path ${STROKE} stroke-width="1.9" stroke-linejoin="round" d="M2.3 5.4h4.6l2-3h6.2l2 3h4.6q.8 0 .8.8v14q0 .8-.8.8H2.3q-.8 0-.8-.8v-14q0-.8.8-.8z"/><circle ${STROKE} stroke-width="1.9" cx="12" cy="12.6" r="4"/>`,
  close: `<path ${STROKE} stroke-width="2" stroke-linecap="round" d="m3 3 18 18M21 3 3 21"/>`,
  back: `<path ${STROKE} stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M16.5 2 7 12l9.5 10"/>`,
  more: `<circle fill="currentColor" cx="2.6" cy="12" r="2.2"/><circle fill="currentColor" cx="12" cy="12" r="2.2"/><circle fill="currentColor" cx="21.4" cy="12" r="2.2"/>`,
  add: `<circle ${STROKE} stroke-width="2" cx="12" cy="12" r="10.8"/><path ${STROKE} stroke-width="2" stroke-linecap="round" d="M12 7v10M7 12h10"/>`,
  saved: `<circle fill="currentColor" cx="12" cy="12" r="11.8"/><path fill="none" stroke="#141115" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="m7 12.4 3.4 3.4L17 9"/>`,
  verified: `<path fill="currentColor" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" d="m12 1.8 2.9 2.3 3.6-.6 1.2 3.5 3.3 1.6-.7 3.4 1.4 3-2.9 2.2-.6 3.5-3.6.1L12 22.200l-3.200-1.400-3.600-.100-.600-3.500L1.700 15l1.400-3-.7-3.400L5.700 7l1.200-3.500 3.600.6z" transform="translate(.6 .6) scale(.95)"/><path fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="m8 12.300 2.800 2.800 5.200-5.600"/>`,
  shuffle: `<path ${STROKE} stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M1 4.500h2.500q2.400 0 4 1.900l7.300 9.200q1.600 1.900 4 1.900H22M1 19.500h2.500q2.400 0 4-1.900l1.200-1.500M13.300 8.300l1.500-1.900q1.600-1.900 4-1.900H22M19 1.200l3.400 3.300L19 7.800M19 14.200l3.400 3.300-3.400 3.300"/>`,
  play: `<path fill="currentColor" stroke="currentColor" stroke-width="1.500" stroke-linejoin="round" d="M5 2.500v19L21.500 12z"/>`,
  pause: `<path fill="currentColor" d="M4 2h5.500v20H4zM14.500 2H20v20h-5.500z"/>`,
  video: `<rect ${STROKE} stroke-width="2" x="1.200" y="2.500" width="21.600" height="19" rx="1.500"/><path fill="currentColor" d="M9 7.500v9l7.500-4.500z"/>`,
} as const;

export type IconName = keyof typeof ICON_GLYPHS;

interface IconProps {
  name: IconName;
  size: number;
  color: string;
}

function buildIconUri(name: IconName, color: string): string {
  const glyph = ICON_GLYPHS[name].replaceAll('currentColor', color);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24">${glyph}</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function Icon({ name, size, color }: IconProps) {
  return (
    <Image
      accessible={false}
      source={{ uri: buildIconUri(name, color) }}
      style={{ width: size, height: size }}
      contentFit="contain"
    />
  );
}
