import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { PressableScale } from '@/components/ui/pressable-scale';
import { ArtistActionBar } from '@/features/artist/artist-action-bar';
import { ArtistHeroHeader } from '@/features/artist/artist-hero-header';
import { ArtistPopularTrackRow } from '@/features/artist/artist-popular-track-row';
import {
  ArtistClipRow,
  ArtistEventRow,
  ArtistMerchRow,
} from '@/features/artist/artist-secondary-rows';
import { ArtistTabStrip } from '@/features/artist/artist-tab-strip';
import {
  presentInfoAlert,
  presentNativeActionMenu,
} from '@/lib/feedback/native-menu';
import {
  useArtistProfileQuery,
  useToggleArtistFollowMutation,
  useToggleSavedItemMutation,
  useUpdatePlaybackMutation,
} from '@/lib/queries/music-queries';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type {
  ArtistClip,
  ArtistEventItem,
  ArtistMerchItem,
  ArtistPopularTrack,
} from '@/types/music';

type ArtistSectionEntry =
  | { kind: 'track'; entry: ArtistPopularTrack }
  | { kind: 'clip'; entry: ArtistClip }
  | { kind: 'event'; entry: ArtistEventItem }
  | { kind: 'merch'; entry: ArtistMerchItem };

export interface ArtistProfileScreenProps {
  artistSlug: string;
}

export function ArtistProfileScreen({ artistSlug }: ArtistProfileScreenProps) {
  const {
    data: artistProfile,
    isLoading,
    error,
    refetch,
  } = useArtistProfileQuery(artistSlug);

  const [selectedTab, setSelectedTab] = useState<string>('Music');

  const activeTab =
    artistProfile?.tabs && artistProfile.tabs.length > 0
      ? artistProfile.tabs.includes(selectedTab)
        ? selectedTab
        : artistProfile.tabs[0]
      : selectedTab;

  const followMutation = useToggleArtistFollowMutation();
  const saveMutation = useToggleSavedItemMutation();
  const playbackMutation = useUpdatePlaybackMutation(artistSlug);

  function handleGoBack() {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/search');
  }

  function handleTogglePlay() {
    if (!artistProfile) {
      return;
    }

    const activeTrackId =
      artistProfile.playback.activeTrackId ??
      artistProfile.popularTracks[0]?.id ??
      null;

    playbackMutation.mutate({
      trackId: activeTrackId,
      isPlaying: !artistProfile.playback.isPlaying,
    });
  }

  function handleToggleShuffle() {
    if (!artistProfile) {
      return;
    }

    playbackMutation.mutate({
      shuffleEnabled: !artistProfile.playback.shuffleEnabled,
    });
  }

  function handleSelectTrack(trackId: string) {
    if (!artistProfile) {
      return;
    }

    const isSameTrack = artistProfile.playback.activeTrackId === trackId;

    playbackMutation.mutate({
      trackId,
      isPlaying: isSameTrack ? !artistProfile.playback.isPlaying : true,
    });
  }

  function handleOpenClipPreview() {
    if (!artistProfile) {
      return;
    }

    const featuredClip = artistProfile.clips[0];
    presentInfoAlert(
      featuredClip ? featuredClip.title : `${artistProfile.name} Clip`,
      featuredClip
        ? `${artistProfile.name} • ${featuredClip.durationLabel}`
        : `Previewing short clip from ${artistProfile.name}.`,
    );
  }

  function handleOpenArtistMenu() {
    if (!artistProfile) {
      return;
    }

    presentNativeActionMenu(artistProfile.name, [
      {
        label: artistProfile.isFollowing ? 'Unfollow' : 'Follow',
        onSelect: () => {
          followMutation.mutate({ slug: artistProfile.slug });
        },
      },
      {
        label: 'View Clips',
        onSelect: () => {
          setSelectedTab('Clips');
        },
      },
    ]);
  }

  if (isLoading) {
    return (
      <View style={styles.statusScreen} testID="artist-loading-indicator">
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  if (error || !artistProfile) {
    return (
      <View style={styles.statusScreen} testID="artist-error-state">
        <Text style={styles.errorTitle}>Unable to load artist</Text>
        <Text style={styles.errorBody}>
          Check your connection to the local music catalog and try again.
        </Text>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Retry loading artist"
          onPress={() => {
            void refetch();
          }}
          style={styles.retryButton}
        >
          <Text style={styles.retryLabel}>Try again</Text>
        </PressableScale>
      </View>
    );
  }

  const sectionHeading = activeTab === 'Music' ? 'Popular' : activeTab;

  const sectionEntries: ArtistSectionEntry[] = (() => {
    if (activeTab === 'Clips') {
      return artistProfile.clips.map((entry) => ({ kind: 'clip', entry }));
    }

    if (activeTab === 'Events') {
      return artistProfile.events.map((entry) => ({ kind: 'event', entry }));
    }

    if (activeTab === 'Merch') {
      return artistProfile.merch.map((entry) => ({ kind: 'merch', entry }));
    }

    return artistProfile.popularTracks.map((entry) => ({
      kind: 'track',
      entry,
    }));
  })();

  function renderProfileHeader() {
    if (!artistProfile) {
      return null;
    }

    return (
      <View>
        <ArtistHeroHeader
          artistName={artistProfile.name}
          heroImageKey={artistProfile.heroImageKey}
          onGoBack={handleGoBack}
        />

        <ArtistActionBar
          artistName={artistProfile.name}
          monthlyListenersLabel={artistProfile.monthlyListenersLabel}
          clipPreviewImageKey={artistProfile.clipPreviewImageKey}
          isFollowing={artistProfile.isFollowing}
          playback={artistProfile.playback}
          isFollowPending={followMutation.isPending}
          isPlaybackPending={playbackMutation.isPending}
          onOpenClipPreview={handleOpenClipPreview}
          onToggleFollow={() => {
            followMutation.mutate({ slug: artistProfile.slug });
          }}
          onOpenArtistMenu={handleOpenArtistMenu}
          onToggleShuffle={handleToggleShuffle}
          onTogglePlay={handleTogglePlay}
        />

        <ArtistTabStrip
          tabs={artistProfile.tabs}
          activeTab={activeTab}
          onSelectTab={setSelectedTab}
        />

        <Text style={styles.sectionHeading} accessibilityRole="header">
          {sectionHeading}
        </Text>
      </View>
    );
  }

  function renderSectionEntry({ item: sectionEntry }: { item: ArtistSectionEntry }) {
    if (sectionEntry.kind === 'track') {
      return (
        <ArtistPopularTrackRow
          track={sectionEntry.entry}
          isActiveTrack={
            artistProfile?.playback.activeTrackId === sectionEntry.entry.id
          }
          isPlaying={Boolean(artistProfile?.playback.isPlaying)}
          onSelectTrack={handleSelectTrack}
          onToggleSaveTrack={(trackId) => {
            saveMutation.mutate({ itemId: trackId });
          }}
        />
      );
    }

    if (sectionEntry.kind === 'clip') {
      return (
        <ArtistClipRow
          clip={sectionEntry.entry}
          onSelectClip={(clip) => {
            presentInfoAlert(
              clip.title,
              `${artistProfile?.name ?? ''} • ${clip.durationLabel}`,
            );
          }}
        />
      );
    }

    if (sectionEntry.kind === 'event') {
      return (
        <ArtistEventRow
          artistEvent={sectionEntry.entry}
          isSavePending={saveMutation.isPending}
          onToggleSave={(eventId) => {
            saveMutation.mutate({ itemId: eventId });
          }}
        />
      );
    }

    return (
      <ArtistMerchRow
        merchItem={sectionEntry.entry}
        onSelectMerch={(merchItem) => {
          presentInfoAlert(
            merchItem.title,
            `${merchItem.priceDisplay} • Official ${artistProfile?.name ?? ''} merch`,
          );
        }}
      />
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={sectionEntries}
        keyExtractor={(sectionEntry) => `${sectionEntry.kind}-${sectionEntry.entry.id}`}
        ListHeaderComponent={renderProfileHeader}
        renderItem={renderSectionEntry}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  listContent: {
    paddingBottom: layout.tabBarClearance,
  },
  sectionHeading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    paddingHorizontal: layout.screenHorizontalPadding,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  statusScreen: {
    flex: 1,
    backgroundColor: colors.artistBackground,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.sm,
  },
  errorTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  errorBody: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.sm,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.textPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.artistBackground,
  },
});
