import type { ReactElement } from 'react';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { SaveButton } from '@/components/save-button';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { useSaveItem } from '@/hooks/use-save-item';
import { showActionMenu } from '@/lib/action-menu';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistPopularTrack,
  ArtistProfileResponse,
  PlaybackUpdateInput,
} from '@/types/music';

const ACTIVE_TRACK_COLOR = '#1ED860';

export interface ArtistTabRow {
  id: string;
  element: ReactElement;
}

/** Builds the list rows shown under the selected content tab. */
export function buildArtistTabRows({
  artist,
  tabLabel,
  updatePlayback,
}: {
  artist: ArtistProfileResponse;
  tabLabel: string;
  updatePlayback: (input: PlaybackUpdateInput) => void;
}): ArtistTabRow[] {
  const { activeTrackId, isPlaying } = artist.playback;

  switch (tabLabel) {
    case 'Music':
      return [
        {
          id: 'popular-heading',
          element: (
            <Text accessibilityRole="header" style={styles.sectionHeading}>
              Popular
            </Text>
          ),
        },
        ...artist.popularTracks.map((track) => ({
          id: track.id,
          element: (
            <PopularTrackRow
              track={track}
              isActive={track.id === activeTrackId}
              onPress={() =>
                updatePlayback(
                  track.id === activeTrackId
                    ? { isPlaying: !isPlaying }
                    : { trackId: track.id, isPlaying: true },
                )
              }
            />
          ),
        })),
      ];
    case 'Clips':
      return artist.clips.map((clip) => ({
        id: clip.id,
        element: <ClipRow clip={clip} />,
      }));
    case 'Events':
      return artist.events.map((event) => ({
        id: event.id,
        element: <EventRow event={event} />,
      }));
    case 'Merch':
      return artist.merch.map((merchItem) => ({
        id: merchItem.id,
        element: <MerchRow merchItem={merchItem} />,
      }));
    default:
      return [];
  }
}

function PopularTrackRow({
  track,
  isActive,
  onPress,
}: {
  track: ArtistPopularTrack;
  isActive: boolean;
  onPress: () => void;
}) {
  const saveItem = useSaveItem();

  function openTrackMenu() {
    showActionMenu(track.title, [
      {
        label: track.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: () =>
          saveItem.mutate({ itemId: track.id, saved: !track.isSaved }),
      },
    ]);
  }

  return (
    <View style={styles.row}>
      <FeedbackPressable
        testID={`track-${track.id}`}
        accessibilityLabel={`${track.title}, ${track.playCountDisplay} plays`}
        accessibilityState={{ selected: isActive }}
        accessibilityValue={track.isSaved ? { text: 'Saved to Library' } : undefined}
        onPress={onPress}
        style={styles.trackButton}
      >
        <Text style={styles.rank}>{track.rank}</Text>
        <Image
          source={IMAGE_ASSETS[track.imageKey]}
          style={[styles.artwork, styles.trackArtwork]}
        />

        <View style={styles.rowText}>
          <Text
            numberOfLines={1}
            style={[styles.rowTitle, isActive && styles.activeRowTitle]}
          >
            {track.title}
          </Text>
          <View style={styles.trackDetail}>
            {track.hasVideo && (
              <>
                <SymbolView
                  name="play.rectangle"
                  tintColor={colors.textSecondary}
                  size={13}
                />
                <Text style={styles.rowSubtitle}>Video •</Text>
              </>
            )}
            <Text style={styles.rowSubtitle}>{track.playCountDisplay}</Text>
          </View>
        </View>
      </FeedbackPressable>

      <FeedbackPressable
        accessibilityLabel={`More options for ${track.title}`}
        onPress={openTrackMenu}
        style={styles.menuButton}
      >
        <SymbolView name="ellipsis" tintColor={colors.textMuted} size={20} />
      </FeedbackPressable>
    </View>
  );
}

function ClipRow({ clip }: { clip: ArtistClip }) {
  return (
    <FeedbackPressable
      accessibilityLabel={`${clip.title}, ${clip.durationLabel}`}
      onPress={() => Alert.alert(clip.title, clip.durationLabel)}
      style={[styles.row, styles.paddedRow]}
    >
      <Image source={IMAGE_ASSETS[clip.imageKey]} style={styles.artwork} />
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{clip.title}</Text>
        <Text style={styles.rowSubtitle}>{clip.durationLabel}</Text>
      </View>
    </FeedbackPressable>
  );
}

function EventRow({ event }: { event: ArtistEventItem }) {
  return (
    <View style={[styles.row, styles.paddedRow]}>
      <View style={styles.dateBox}>
        <Text style={styles.dateMonth}>{event.monthShort}</Text>
        <Text style={styles.dateDay}>{event.dayOfMonth}</Text>
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{event.title}</Text>
        <Text style={styles.rowSubtitle}>{event.subtitle}</Text>
      </View>
      <SaveButton
        itemId={event.id}
        itemTitle={event.venue}
        isSaved={event.isSaved}
      />
    </View>
  );
}

function MerchRow({ merchItem }: { merchItem: ArtistMerchItem }) {
  return (
    <View style={[styles.row, styles.paddedRow]}>
      <Image source={IMAGE_ASSETS[merchItem.imageKey]} style={styles.artwork} />
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{merchItem.title}</Text>
        <Text style={styles.rowSubtitle}>{merchItem.priceDisplay}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeading: {
    ...typography.sectionTitle,
    fontSize: 19,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.lg,
    color: colors.textPrimary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
  },
  paddedRow: {
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  trackButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingLeft: spacing.lg,
  },
  rank: {
    width: 26,
    color: colors.textPrimary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  trackArtwork: {
    marginRight: spacing.md,
  },
  artwork: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  rowText: {
    flex: 1,
    gap: spacing.xs,
  },
  rowTitle: {
    color: colors.textPrimary,
    fontSize: 16,
  },
  activeRowTitle: {
    color: ACTIVE_TRACK_COLOR,
  },
  trackDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  rowSubtitle: {
    color: colors.textSecondary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  menuButton: {
    width: 44,
    height: 44,
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateBox: {
    width: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  dateMonth: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '600',
  },
  dateDay: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
});
