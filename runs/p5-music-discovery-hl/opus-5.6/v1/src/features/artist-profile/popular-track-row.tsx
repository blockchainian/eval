import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { IconButton } from '@/components/ui/icon-button';
import { useSetItemSaved } from '@/hooks/use-set-item-saved';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { showActionMenu } from '@/lib/native/show-action-menu';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistPopularTrack } from '@/types/music';

export interface PopularTrackRowProps {
  track: ArtistPopularTrack;
  isActive: boolean;
  isPlaying: boolean;
  onPress: () => void;
}

export function PopularTrackRow({
  track,
  isActive,
  isPlaying,
  onPress,
}: PopularTrackRowProps) {
  const setItemSaved = useSetItemSaved();

  function openTrackMenu() {
    showActionMenu(track.title, [
      {
        label: track.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () =>
          setItemSaved({ itemId: track.id, isSaved: !track.isSaved }),
      },
    ]);
  }

  return (
    <View style={styles.row}>
      <FeedbackPressable
        testID={`popular-track-${track.id}`}
        accessibilityLabel={[
          `${track.rank}`,
          track.title,
          track.hasVideo ? 'Video' : null,
          `${track.playCountDisplay} plays`,
        ]
          .filter(Boolean)
          .join(', ')}
        accessibilityHint={
          isActive && isPlaying ? 'Pauses this track' : 'Plays this track'
        }
        accessibilityState={{ selected: isActive }}
        onPress={onPress}
        style={styles.trackLink}
      >
        <Text style={styles.rank}>{track.rank}</Text>
        <Image
          accessible={false}
          source={IMAGE_ASSETS[track.imageKey]}
          contentFit="cover"
          style={styles.cover}
        />

        <View style={styles.text}>
          <Text
            numberOfLines={1}
            style={[styles.title, isActive && styles.activeTitle]}
          >
            {track.title}
          </Text>
          <View style={styles.subtitleLine}>
            {track.hasVideo ? (
              <>
                <SymbolView
                  name="play.rectangle"
                  size={14}
                  tintColor={colors.textSecondary}
                />
                <Text style={styles.subtitle}>Video •</Text>
              </>
            ) : null}
            <Text numberOfLines={1} style={styles.subtitle}>
              {track.playCountDisplay}
            </Text>
          </View>
        </View>
      </FeedbackPressable>

      <IconButton
        testID={`track-overflow-button-${track.id}`}
        accessibilityLabel={`More options for ${track.title}`}
        symbolName="ellipsis"
        symbolSize={20}
        tintColor={colors.textSecondary}
        onPress={openTrackMenu}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 10,
  },
  trackLink: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.sm,
    paddingVertical: spacing.sm,
  },
  rank: {
    minWidth: 30,
    marginRight: spacing.xs,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    color: colors.textPrimary,
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
  },
  text: {
    flex: 1,
    gap: 5,
    marginLeft: spacing.md,
  },
  title: {
    ...typography.body,
    color: colors.textPrimary,
  },
  activeTitle: {
    color: colors.accent,
  },
  subtitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  subtitle: {
    ...typography.caption,
    fontVariant: ['tabular-nums'],
    color: colors.textSecondary,
  },
});
