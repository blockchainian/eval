/**
 * READ-ONLY starter asset registry.
 * Maps every mock-api AssetKey to its bundled static PNG asset.
 */
import type { ImageSource } from 'expo-image';
import type { AssetKey } from '@/types/music';

export const IMAGE_ASSETS: Record<AssetKey, ImageSource> = {
  'browse-music': require('../../../assets/images/browse-music.png'),
  'browse-podcasts': require('../../../assets/images/browse-podcasts.png'),
  'browse-audiobooks': require('../../../assets/images/browse-audiobooks.png'),
  'browse-live-events': require('../../../assets/images/browse-live-events.png'),
  'discover-music-for-you': require('../../../assets/images/discover-music-for-you.png'),
  'discover-avoidant': require('../../../assets/images/discover-avoidant.png'),
  'discover-sad-girl': require('../../../assets/images/discover-sad-girl.png'),
  'browse-2025-music': require('../../../assets/images/browse-2025-music.png'),
  'browse-2025-podcasts': require('../../../assets/images/browse-2025-podcasts.png'),
  'artist-laufey-avatar': require('../../../assets/images/artist-laufey-avatar.png'),
  'featuring-this-is-laufey': require('../../../assets/images/featuring-this-is-laufey.png'),
  'featuring-laufey-radio': require('../../../assets/images/featuring-laufey-radio.png'),
  'featuring-pop-rising-2025': require('../../../assets/images/featuring-pop-rising-2025.png'),
  'cover-from-the-start': require('../../../assets/images/cover-from-the-start.png'),
  'cover-holiday-album': require('../../../assets/images/cover-holiday-album.png'),
  'cover-lover-girl': require('../../../assets/images/cover-lover-girl.png'),
  'cover-best-laufey-songs': require('../../../assets/images/cover-best-laufey-songs.png'),
  'cover-santa-baby': require('../../../assets/images/cover-santa-baby.png'),
  'cover-winter-wonderland': require('../../../assets/images/cover-winter-wonderland.png'),
  'cover-falling-behind': require('../../../assets/images/cover-falling-behind.png'),
  'artist-laufey-hero': require('../../../assets/images/artist-laufey-hero.png'),
  'artist-laufey-clip-thumb': require('../../../assets/images/artist-laufey-clip-thumb.png'),
};
