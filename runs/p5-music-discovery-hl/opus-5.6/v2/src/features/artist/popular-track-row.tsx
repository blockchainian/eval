import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { useSaveLibraryItem } from '@/hooks/use-save-library-item';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { ArtistPopularTrack } from '@/types/music';
import { getLibraryActionLabel } from '@/utils/get-library-action-label';
import { showActionMenu } from '@/utils/show-action-menu';

interface PopularTrackRowProps {
  track: ArtistPopularTrack;
  isActive: boolean;
  onPress: () => void;
}

export function PopularTrackRow({ track, isActive, onPress }: PopularTrackRowProps) {
  const saveLibraryItem = useSaveLibraryItem();

  const openTrackMenu = () => {
    showActionMenu(track.title, [
      {
        label: getLibraryActionLabel(track.isSaved),
        onSelect: () => saveLibraryItem({ itemId: track.id, isSaved: !track.isSaved }),
      },
    ]);
  };

  return (
    <View style={styles.row}>
      <HapticPressable
        accessibilityLabel={`${track.title}, ${track.playCountDisplay} plays`}
        accessibilityState={{ selected: isActive }}
        onPress={onPress}
        style={styles.trackButton}
      >
        <Text style={styles.rank}>{track.rank}</Text>
        <Image
          accessible={false}
          source={IMAGE_ASSETS[track.imageKey]}
          style={styles.cover}
          contentFit="cover"
        />
        <View style={styles.text}>
          <Text numberOfLines={1} style={[styles.title, isActive && styles.activeTitle]}>
            {track.title}
          </Text>
          <View style={styles.details}>
            {track.hasVideo && (
              <>
                <Icon name="video" size={12} color={colors.textSecondary} />
                <Text style={styles.detailText}>Video •</Text>
              </>
            )}
            <Text style={styles.detailText}>{track.playCountDisplay}</Text>
          </View>
        </View>
      </HapticPressable>

      <IconButton
        icon="more"
        iconSize={18}
        color={colors.textSecondary}
        accessibilityLabel={`More options for ${track.title}`}
        onPress={openTrackMenu}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: layout.screenPadding,
    paddingRight: 10,
  },
  trackButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: layout.mediaSize,
  },
  rank: {
    minWidth: 13,
    marginRight: 13,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    color: colors.textPrimary,
  },
  cover: {
    width: layout.mediaSize,
    height: layout.mediaSize,
    borderRadius: radius.xs,
  },
  text: {
    flex: 1,
    gap: 4,
    paddingLeft: spacing.md,
  },
  title: {
    ...typography.body,
    color: colors.textPrimary,
  },
  activeTitle: {
    color: colors.activeTrack,
  },
  details: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  detailText: {
    ...typography.caption,
    fontVariant: ['tabular-nums'],
    color: colors.textSecondary,
  },
});
