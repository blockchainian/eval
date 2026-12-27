import type { ReactNode } from 'react';
import type { ColorValue } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '@/theme';

export interface IconProps {
  size?: number;
  color?: ColorValue;
}

export function HomeIcon(props: IconProps) {
  return (
    <OutlineIcon {...props}>
      <Path d="M3 8.2 12 2.5l9 5.7V21.5h-6.2v-6.6H9.2v6.6H3Z" />
    </OutlineIcon>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <OutlineIcon {...props}>
      <Circle cx={10.5} cy={10.5} r={8.5} />
      <Path d="m16.6 16.6 5.4 5.4" />
    </OutlineIcon>
  );
}

export function ActiveSearchIcon({ color = colors.textPrimary, ...props }: IconProps) {
  return (
    <OutlineIcon color={color} strokeWidth={2.2} {...props}>
      <Circle cx={10.5} cy={10.5} r={8.7} />
      <Circle cx={10.5} cy={10.5} r={5.2} fill={color} stroke="none" />
      <Path d="m16.8 16.8 5.4 5.4" />
    </OutlineIcon>
  );
}

export function LibraryIcon(props: IconProps) {
  return (
    <OutlineIcon {...props}>
      <Path d="M3 2.2v19.6M9 2.2v19.6M15 2.8l6 3.4v14.8h-6Z" />
    </OutlineIcon>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <OutlineIcon {...props}>
      <Path d="M12 1.5v21M1.5 12h21" />
    </OutlineIcon>
  );
}

export function CameraIcon(props: IconProps) {
  return (
    <OutlineIcon {...props}>
      <Path d="M1.4 6.2h5L8.6 3h6.8l2.2 3.2h5v14.6H1.4Z" />
      <Circle cx={12} cy={13} r={4} />
    </OutlineIcon>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <OutlineIcon {...props}>
      <Path d="m3 3 18 18M21 3 3 21" />
    </OutlineIcon>
  );
}

export function BackIcon(props: IconProps) {
  return (
    <OutlineIcon {...props}>
      <Path d="M16.5 2.5 7 12l9.5 9.5" />
    </OutlineIcon>
  );
}

export function MoreIcon({ size = 24, color = colors.textSecondary }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Circle cx={4.5} cy={12} r={1.8} />
      <Circle cx={12} cy={12} r={1.8} />
      <Circle cx={19.5} cy={12} r={1.8} />
    </Svg>
  );
}

export function ShuffleIcon(props: IconProps) {
  return (
    <OutlineIcon {...props}>
      <Path d="M.5 5h2.7c1.6 0 3 .7 4 1.9l1.6 1.9M.5 19h2.7c1.6 0 3-.7 4-1.9L16 6.9c1-1.2 2.4-1.9 4-1.9h2.5M13 15.2l3 1.9c1 1.2 2.4 1.9 4 1.9h2.5M18.8 1.5 22.5 5l-3.7 3.5M18.8 15.5l3.7 3.5-3.7 3.5" />
    </OutlineIcon>
  );
}

export function PlayIcon({ size = 24, color = colors.onAccent }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Path d="M5 3.2v17.6c0 .8.8 1.2 1.5.8l14.6-8.8c.6-.4.6-1.2 0-1.6L6.5 2.4C5.8 2 5 2.4 5 3.2Z" />
    </Svg>
  );
}

export function PauseIcon({ size = 24, color = colors.onAccent }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Rect x={5} y={3} width={5} height={18} rx={1} />
      <Rect x={14} y={3} width={5} height={18} rx={1} />
    </Svg>
  );
}

export function VideoIcon({ size = 12, color = colors.textSecondary }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Rect x={1} y={2} width={22} height={20} rx={1.5} fill="none" stroke={color} strokeWidth={2} />
      <Path d="M8.5 7v10l8-5Z" />
    </Svg>
  );
}

export function AddCircleIcon(props: IconProps) {
  return (
    <OutlineIcon {...props}>
      <Circle cx={12} cy={12} r={10.7} />
      <Path d="M12 6.5v11M6.5 12h11" />
    </OutlineIcon>
  );
}

export function SavedCircleIcon({ size = 24, color = colors.accent }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={11.7} fill={color} />
      <Path d="m6.8 12.3 3.6 3.6 7-7.3" fill="none" stroke={colors.onAccent} strokeWidth={2.4} />
    </Svg>
  );
}

export function VerifiedIcon({ size = 12, color = colors.verifiedBlue }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M12 .5l3 2.6 3.9-.6 1 3.8 3.6 1.7-1.5 3.7 1.5 3.7-3.6 1.7-1 3.8-3.9-.6-3 2.6-3-2.6-3.9.6-1-3.8L.5 15.4 2 11.7.5 8l3.6-1.7 1-3.8 3.9.6Z"
        fill={color}
      />
      <Path d="m7.5 12 3 3 6-6" fill="none" stroke={colors.textPrimary} strokeWidth={2} />
    </Svg>
  );
}

interface OutlineIconProps extends IconProps {
  strokeWidth?: number;
  children: ReactNode;
}

function OutlineIcon({
  size = 24,
  color = colors.textSecondary,
  strokeWidth = 2,
  children,
}: OutlineIconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    >
      {children}
    </Svg>
  );
}
