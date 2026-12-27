import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { ArtistEventRow } from '@/components/music/artist-event-row';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { useSaveItem, useUpdatePlayback } from '@/lib/api/music-queries';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { showActionSheet } from '@/lib/native/action-sheet';
import { colors, spacing, typography } from '@/theme';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistPopularTrack,
  ArtistProfileResponse,
  AssetKey,
  PlaybackState,
} from '@/types/music';

export type ArtistTabRowContent =
  | { kind: 'track'; id: string; track: ArtistPopularTrack }
  | { kind: 'clip'; id: string; clip: ArtistClip }
  | { kind: 'event'; id: string; event: ArtistEventItem }
  | { kind: 'merch'; id: string; merchItem: ArtistMerchItem };

export interface ArtistTabContent {
  heading: string;
  rows: ArtistTabRowContent[];
}

export function buildArtistTabContent(
  artist: ArtistProfileResponse,
  tab: string,
): ArtistTabContent {
  switch (tab) {
    case 'Music':
      return {
        heading: 'Popular',
        rows: artist.popularTracks.map((track) => ({
          kind: 'track',
          id: track.id,
          track,
        })),
      };
    case 'Clips':
      return {
        heading: tab,
        rows: artist.clips.map((clip) => ({ kind: 'clip', id: clip.id, clip })),
      };
    case 'Events':
      return {
        heading: tab,
        rows: artist.events.map((event) => ({
          kind: 'event',
          id: event.id,
          event,
        })),
      };
    case 'Merch':
      return {
        heading: tab,
        rows: artist.merch.map((merchItem) => ({
          kind: 'merch',
          id: merchItem.id,
          merchItem,
        })),
      };
    default:
      return { heading: tab, rows: [] };
  }
}

export interface ArtistTabRowProps {
  row: ArtistTabRowContent;
  playback: PlaybackState;
}

export function ArtistTabRow({ row, playback }: ArtistTabRowProps) {
  switch (row.kind) {
    case 'track':
      return <PopularTrackRow track={row.track} playback={playback} />;
    case 'clip':
      return (
        <ArtistMediaRow
          imageKey={row.clip.imageKey}
          title={row.clip.title}
          subtitle={row.clip.durationLabel}
        />
      );
    case 'event':
      return <ArtistEventRow event={row.event} />;
    case 'merch':
      return (
        <ArtistMediaRow
          imageKey={row.merchItem.imageKey}
          title={row.merchItem.title}
          subtitle={row.merchItem.priceDisplay}
        />
      );
  }
}

interface PopularTrackRowProps {
  track: ArtistPopularTrack;
  playback: PlaybackState;
}

function PopularTrackRow({ track, playback }: PopularTrackRowProps) {
  const saveItem = useSaveItem();
  const updatePlayback = useUpdatePlayback();
  const isActive = playback.activeTrackId === track.id;

  function playOrPauseTrack() {
    updatePlayback.mutate({
      update: isActive
        ? { isPlaying: !playback.isPlaying }
        : { trackId: track.id, isPlaying: true },
      previousPlayback: playback,
    });
  }

  function openTrackMenu() {
    showActionSheet({
      title: track.title,
      actions: [
        {
          label: track.isSaved ? 'Remove from Library' : 'Save to Library',
          onSelect: () =>
            saveItem.mutate({ itemId: track.id, isSaved: !track.isSaved }),
        },
      ],
    });
  }

  return (
    <View style={styles.trackRow}>
      <HapticPressable
        accessibilityLabel={`${track.title}, ${track.hasVideo ? 'video, ' : ''}${track.playCountDisplay} plays`}
        accessibilityState={{ selected: isActive }}
        onPress={playOrPauseTrack}
        style={styles.trackPressArea}
      >
        <Text style={styles.rank}>{track.rank}</Text>

        <Image source={IMAGE_ASSETS[track.imageKey]} style={styles.artwork} />

        <View style={styles.rowText}>
          <Text
            numberOfLines={1}
            style={[styles.rowTitle, isActive && styles.activeTrackTitle]}
          >
            {track.title}
          </Text>

          <View style={styles.trackDetails}>
            {track.hasVideo && (
              <SymbolView
                name="play.rectangle"
                size={15}
                tintColor={colors.textSecondary}
              />
            )}
            <Text numberOfLines={1} style={styles.rowSubtitle}>
              {track.hasVideo && 'Video • '}
              {track.playCountDisplay}
            </Text>
          </View>
        </View>
      </HapticPressable>

      <HapticPressable
        accessibilityLabel={`More options for ${track.title}`}
        onPress={openTrackMenu}
        style={styles.trackMenuButton}
      >
        <SymbolView name="ellipsis" size={21} tintColor={colors.iconMuted} />
      </HapticPressable>
    </View>
  );
}

interface ArtistMediaRowProps {
  imageKey: AssetKey;
  title: string;
  subtitle: string;
}

function ArtistMediaRow({ imageKey, title, subtitle }: ArtistMediaRowProps) {
  return (
    <View
      accessible
      accessibilityLabel={`${title}, ${subtitle}`}
      style={styles.mediaRow}
    >
      <Image source={IMAGE_ASSETS[imageKey]} style={styles.artwork} />

      <View style={styles.rowText}>
        <Text numberOfLines={1} style={styles.rowTitle}>
          {title}
        </Text>
        <Text numberOfLines={1} style={styles.rowSubtitle}>
          {subtitle}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Popular tracks
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 10,
  },
  trackPressArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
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
  activeTrackTitle: {
    color: colors.accent,
  },
  trackDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  trackMenuButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Shared by every row
  mediaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  artwork: {
    width: 48,
    height: 48,
    marginRight: spacing.md,
    borderRadius: 4,
    borderCurve: 'continuous',
  },
  rowText: {
    flex: 1,
    gap: 6,
  },
  rowTitle: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  rowSubtitle: {
    ...typography.body,
    flexShrink: 1,
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
    color: colors.textSecondary,
  },
});
