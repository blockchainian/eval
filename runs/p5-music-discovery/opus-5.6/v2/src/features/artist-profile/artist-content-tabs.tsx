import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { EventRow } from '@/components/music/event-row';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { PopularTrackRow } from '@/features/artist-profile/popular-track-row';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistProfileResponse, AssetKey } from '@/types/music';

export interface ArtistContentTabsProps {
  artist: ArtistProfileResponse;
}

export function ArtistContentTabs({ artist }: ArtistContentTabsProps) {
  const [activeTabLabel, setActiveTabLabel] = useState(artist.tabs[0]);

  return (
    <View>
      <View accessibilityRole="tablist" style={styles.tabList}>
        {artist.tabs.map((tabLabel) => {
          const isActive = tabLabel === activeTabLabel;

          return (
            <HapticPressable
              key={tabLabel}
              accessibilityRole="tab"
              accessibilityLabel={tabLabel}
              accessibilityState={{ selected: isActive }}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              onPress={() => setActiveTabLabel(tabLabel)}
              style={[styles.tab, isActive && styles.activeTab]}
            >
              <Text style={[styles.tabLabel, isActive && styles.activeTabLabel]}>
                {tabLabel}
              </Text>
            </HapticPressable>
          );
        })}
      </View>

      <View style={styles.tabContent}>
        <ArtistTabContent artist={artist} tabLabel={activeTabLabel} />
      </View>
    </View>
  );
}

function ArtistTabContent({
  artist,
  tabLabel,
}: ArtistContentTabsProps & { tabLabel: string | undefined }) {
  switch (tabLabel) {
    case 'Music':
      return (
        <>
          <Text accessibilityRole="header" style={styles.sectionHeading}>
            Popular
          </Text>
          {artist.popularTracks.map((track) => (
            <PopularTrackRow
              key={track.id}
              artistSlug={artist.slug}
              track={track}
              playback={artist.playback}
            />
          ))}
        </>
      );

    case 'Clips':
      return artist.clips.map((clip) => (
        <ArtistMediaRow
          key={clip.id}
          imageKey={clip.imageKey}
          title={clip.title}
          detail={clip.durationLabel}
        />
      ));

    case 'Events':
      return artist.events.map((event) => (
        <EventRow key={event.id} event={event} />
      ));

    case 'Merch':
      return artist.merch.map((merchItem) => (
        <ArtistMediaRow
          key={merchItem.id}
          imageKey={merchItem.imageKey}
          title={merchItem.title}
          detail={merchItem.priceDisplay}
        />
      ));

    default:
      return null;
  }
}

interface ArtistMediaRowProps {
  imageKey: AssetKey;
  title: string;
  detail: string;
}

function ArtistMediaRow({ imageKey, title, detail }: ArtistMediaRowProps) {
  return (
    <View
      accessible
      accessibilityLabel={`${title}, ${detail}`}
      style={styles.mediaRow}
    >
      <Image
        source={IMAGE_ASSETS[imageKey]}
        contentFit="cover"
        style={styles.mediaImage}
      />
      <View style={styles.mediaTitles}>
        <Text numberOfLines={2} style={styles.mediaTitle}>
          {title}
        </Text>
        <Text style={styles.mediaDetail}>{detail}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.xxl,
    paddingTop: 11,
    paddingHorizontal: spacing.lg,
  },
  tab: {
    paddingBottom: 6,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: colors.accent,
  },
  tabLabel: {
    ...typography.rowTitle,
    color: colors.textSecondary,
  },
  activeTabLabel: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  tabContent: {
    gap: spacing.lg,
    paddingTop: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  sectionHeading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  mediaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  mediaImage: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
  },
  mediaTitles: {
    flex: 1,
  },
  mediaTitle: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  mediaDetail: {
    ...typography.caption,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
