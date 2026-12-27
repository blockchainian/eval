import { Image } from 'expo-image';
import type { ColorValue } from 'react-native';

const LINE_ICON_PATHS = {
  home: '<path d="M2.2 8.2 12 2.4l9.8 5.8v13.4h-6.6v-6.9H8.8v6.9H2.2z"/>',
  search:
    '<circle cx="10.4" cy="10.4" r="8.4"/><path d="m16.6 16.6 5.6 5.6"/>',
  searchActive:
    '<circle cx="10.4" cy="10.4" r="8.6"/><circle cx="10.4" cy="10.4" r="3.9" fill="#fff"/><path d="m16.7 16.7 5.5 5.5"/>',
  library:
    '<path d="M2.4 2.2v19.6M9 2.2v19.6"/><path d="m15.2 2.6 6.4 3.6v15.3h-6.4z"/>',
  camera:
    '<path d="M1.4 5.7h5.2l2-3.3h6.8l2 3.3h5.2v15.2H1.4z"/><circle cx="12" cy="12.7" r="4"/>',
  shuffle:
    '<path d="M1 4.2h1.2c2 0 3.4.8 4.6 2.4l1.6 2M1 19.8h1.2c2 0 3.4-.8 4.6-2.4l8.6-10.6c1.2-1.6 2.4-2.4 4.2-2.4h3M13.4 15.2l2 2.2c1.2 1.4 2.4 2.2 4.2 2.2h3M19.5 1.2l3.2 3.2-3.2 3.2M19.5 16.4l3.2 3.2-3.2 3.2"/>',
  create: '<path d="M12 1.6v20.8M1.6 12h20.8"/>',
} as const;

export interface LineIconProps {
  name: keyof typeof LINE_ICON_PATHS;
  color: ColorValue;
}

export function LineIcon({ name, color }: LineIconProps) {
  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${LINE_ICON_PATHS[name]}</svg>`;

  return (
    <Image
      source={{ uri: `data:image/svg+xml,${encodeURIComponent(svgMarkup)}` }}
      style={{ width: 24, height: 24 }}
      tintColor={color as string}
    />
  );
}
