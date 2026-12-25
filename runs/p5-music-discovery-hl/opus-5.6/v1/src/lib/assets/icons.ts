import type { ImageSource } from 'expo-image';

export const ICON_ASSETS = {
  home: require('../../../assets/icons/home.svg'),
  search: require('../../../assets/icons/search.svg'),
  'search-active': require('../../../assets/icons/search-active.svg'),
  library: require('../../../assets/icons/library.svg'),
  create: require('../../../assets/icons/create.svg'),
  camera: require('../../../assets/icons/camera.svg'),
  close: require('../../../assets/icons/close.svg'),
  back: require('../../../assets/icons/back.svg'),
  shuffle: require('../../../assets/icons/shuffle.svg'),
  play: require('../../../assets/icons/play.svg'),
  pause: require('../../../assets/icons/pause.svg'),
  more: require('../../../assets/icons/more.svg'),
  save: require('../../../assets/icons/save.svg'),
  saved: require('../../../assets/icons/saved.svg'),
  verified: require('../../../assets/icons/verified.svg'),
  video: require('../../../assets/icons/video.svg'),
} satisfies Record<string, ImageSource>;

export type IconName = keyof typeof ICON_ASSETS;
