import { StyleSheet, View } from 'react-native';
import { StatusMessage } from '@/components/ui/status-message';
import { ArtworkRow } from '@/features/artist-profile/artwork-row';
import { spacing } from '@/theme';
import type { ArtistClip } from '@/types/music';

export interface ArtistClipsSectionProps {
  clips: ArtistClip[];
}

export function ArtistClipsSection({ clips }: ArtistClipsSectionProps) {
  if (clips.length === 0) {
    return <StatusMessage title="No clips yet" />;
  }

  return (
    <View style={styles.list}>
      {clips.map((clip) => (
        <ArtworkRow
          key={clip.id}
          title={clip.title}
          detail={clip.durationLabel}
          imageKey={clip.imageKey}
          artworkStyle={styles.clipThumbnail}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.lg,
    paddingTop: spacing.lg,
  },
  clipThumbnail: {
    width: 72,
    height: 96,
  },
});
