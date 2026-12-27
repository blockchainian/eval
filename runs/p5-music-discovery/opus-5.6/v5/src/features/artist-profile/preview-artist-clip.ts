import { Alert } from 'react-native';
import type { ArtistClip } from '@/types/music';

export function previewArtistClip(clip: ArtistClip): void {
  Alert.alert(clip.title, `Clip preview • ${clip.durationLabel}`);
}
