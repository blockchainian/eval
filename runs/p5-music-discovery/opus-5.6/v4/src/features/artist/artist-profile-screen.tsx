import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusMessage } from '@/components/ui/status-message';
import { ArtistBackButton } from '@/features/artist/artist-back-button';
import { ArtistContentRow } from '@/features/artist/artist-content-row';
import { ArtistHero } from '@/features/artist/artist-hero';
import { ArtistTabList } from '@/features/artist/artist-tab-list';
import { buildArtistTabSection } from '@/features/artist/artist-tab-section';
import { useTabBarHeight } from '@/hooks/use-tab-bar-height';
import { artistQueryOptions } from '@/lib/api/catalog-queries';
import { colors, spacing, typography } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

export interface ArtistProfileScreenProps {
  slug: string;
}

export function ArtistProfileScreen({ slug }: ArtistProfileScreenProps) {
  const { data: artist, isPending, refetch } = useQuery(artistQueryOptions(slug));
  const { top } = useSafeAreaInsets();

  if (artist) {
    return <ArtistProfile artist={artist} />;
  }

  return (
    <View style={[styles.screen, { paddingTop: top }]}>
      <View style={styles.fallbackHeader}>
        <ArtistBackButton />
      </View>

      {isPending ? (
        <ActivityIndicator color={colors.accent} style={styles.loading} />
      ) : (
        <StatusMessage title="Unable to load artist profile." onRetry={() => void refetch()} />
      )}
    </View>
  );
}

function ArtistProfile({ artist }: { artist: ArtistProfileResponse }) {
  const [selectedTab, setSelectedTab] = useState(artist.tabs[0] ?? '');
  const tabBarHeight = useTabBarHeight();
  const { heading, entries } = buildArtistTabSection(artist, selectedTab);

  return (
    <FlatList
      style={styles.screen}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={{ paddingBottom: tabBarHeight + spacing.xxl }}
      data={entries}
      keyExtractor={(entry) => entry.content.id}
      renderItem={({ item: entry }) => (
        <ArtistContentRow entry={entry} playback={artist.playback} />
      )}
      ListHeaderComponent={
        <>
          <ArtistHero artist={artist} />

          <ArtistTabList
            tabs={artist.tabs}
            selectedTab={selectedTab}
            onSelectTab={setSelectedTab}
          />

          <Text accessibilityRole="header" style={styles.sectionHeading}>
            {heading}
          </Text>
        </>
      }
      ListEmptyComponent={<StatusMessage title={`No ${selectedTab.toLowerCase()} yet`} />}
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.artistBackground,
  },
  fallbackHeader: {
    alignItems: 'flex-start',
    paddingLeft: spacing.sm,
  },
  loading: {
    marginTop: 64,
  },
  sectionHeading: {
    ...typography.sectionTitle,
    lineHeight: 24,
    marginTop: 21,
    marginBottom: 7,
    paddingHorizontal: spacing.lg,
    color: colors.textPrimary,
  },
});
