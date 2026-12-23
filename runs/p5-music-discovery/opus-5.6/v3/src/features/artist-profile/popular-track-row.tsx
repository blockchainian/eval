import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { OverflowMenuButton } from '@/components/music/overflow-menu-button';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { useLibrarySave } from '@/hooks/use-library-save';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing } from '@/theme';
import type { ArtistPopularTrack } from '@/types/music';

interface PopularTrackRowProps {
  track: ArtistPopularTrack;
  isActivelyPlaying: boolean;
  onTogglePlayback: () => void;
}

export function PopularTrackRow({
  track,
  isActivelyPlaying,
  onTogglePlayback,
}: PopularTrackRowProps) {
  const { setLibrarySaved } = useLibrarySave();
  const videoLabelPrefix = track.hasVideo ? 'Video, ' : '';

  return (
    <View style={styles.row}>
      <PressableFeedback
        accessibilityLabel={`${track.rank}, ${track.title}, ${videoLabelPrefix}${track.playCountDisplay} plays`}
        accessibilityState={{ selected: isActivelyPlaying }}
        haptic="impact"
        onPress={onTogglePlayback}
        style={styles.playbackArea}
      >
        <Text maxFontSizeMultiplier={1.4} style={styles.rank}>
          {track.rank}
        </Text>

        <Image
          source={IMAGE_ASSETS[track.imageKey]}
          contentFit="cover"
          style={styles.cover}
        />

        <View style={styles.trackText}>
          <Text
            numberOfLines={1}
            style={[styles.title, isActivelyPlaying && styles.playingTitle]}
          >
            {track.title}
          </Text>

          <View style={styles.playCountLine}>
            {track.hasVideo ? (
              <SymbolView
                name="play.rectangle"
                size={14}
                tintColor={colors.textSecondary}
              />
            ) : null}
            <Text numberOfLines={1} style={styles.playCount}>
              {track.hasVideo ? 'Video • ' : ''}
              {track.playCountDisplay}
            </Text>
          </View>
        </View>
      </PressableFeedback>

      <OverflowMenuButton
        subjectName={track.title}
        menuActions={[
          {
            label: track.isSaved ? 'Remove from Library' : 'Save to Library',
            onSelect: () => {
              setLibrarySaved({ itemId: track.id, saved: !track.isSaved });
            },
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 6,
  },
  playbackArea: {
    flex: 1,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: spacing.lg,
  },
  rank: {
    minWidth: 20,
    color: colors.textPrimary,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    fontWeight: '500',
    textAlign: 'center',
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: 4,
    borderCurve: 'continuous',
  },
  trackText: {
    flex: 1,
    gap: 3,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '500',
  },
  playingTitle: {
    color: colors.accent,
  },
  playCountLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  playCount: {
    flexShrink: 1,
    color: colors.textSecondary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
});
