import type { ColorValue } from 'react-native';
import { Image } from 'expo-image';
import { ICON_ASSETS, type IconName } from '@/lib/assets/icons';

export interface IconProps {
  name: IconName;
  size: number;
  /** Omit to keep the colors drawn in the icon file. */
  color?: ColorValue;
}

export function Icon({ name, size, color }: IconProps) {
  return (
    <Image
      source={ICON_ASSETS[name]}
      style={{ width: size, height: size }}
      contentFit="contain"
      tintColor={color as string | undefined}
      accessible={false}
    />
  );
}
