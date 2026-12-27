import { Alert, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SaveButton } from '@/components/save-button';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { PopularTrackList } from '@/features/artist-profile/popular-track-list';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing } from '@/theme';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistProfileResponse,
} from '@/types/music';

export interface ArtistTabContentProps {
  artist: ArtistProfileResponse;
  tabName: string;
}

export function ArtistTabContent({ artist, tabName }: ArtistTabContentProps) {
  switch (tabName) {
    case 'Music': {
      return (
        <PopularTrackList
          tracks={artist.popularTracks}
          playback={artist.playback}
        />
      );
    }
    case 'Clips': {
      return artist.clips.map((clip) => <ClipRow key={clip.id} clip={clip} />);
    }
    case 'Events': {
      return artist.events.map((event) => (
        <EventRow key={event.id} event={event} />
      ));
    }
    case 'Merch': {
      return artist.merch.map((product) => (
        <MerchRow key={product.id} product={product} />
      ));
    }
    default: {
      return null;
    }
  }
}

function ClipRow({ clip }: { clip: ArtistClip }) {
  return (
    <PressableFeedback
      accessibilityLabel={`${clip.title}, ${clip.durationLabel}`}
      onPress={() => {
        Alert.alert(clip.title, clip.durationLabel);
      }}
      style={styles.row}
    >
      <Image
        source={IMAGE_ASSETS[clip.imageKey]}
        style={styles.artwork}
        contentFit="cover"
      />
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{clip.title}</Text>
        <Text style={styles.rowSubtitle}>{clip.durationLabel}</Text>
      </View>
    </PressableFeedback>
  );
}

function EventRow({ event }: { event: ArtistEventItem }) {
  return (
    <View style={styles.row}>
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
        itemTitle={`event at ${event.venue}`}
        isSaved={event.isSaved}
        iconSize={24}
      />
    </View>
  );
}

function MerchRow({ product }: { product: ArtistMerchItem }) {
  return (
    <View accessible style={styles.row}>
      <Image
        source={IMAGE_ASSETS[product.imageKey]}
        style={styles.artwork}
        contentFit="cover"
      />
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{product.title}</Text>
        <Text style={styles.rowSubtitle}>{product.priceDisplay}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  artwork: {
    width: 48,
    height: 48,
    borderRadius: 4,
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
    fontWeight: '700',
  },
  dateDay: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    color: colors.textPrimary,
    fontSize: 16,
  },
  rowSubtitle: {
    color: colors.textSecondary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
});
