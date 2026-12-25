import { StyleSheet, Text, View } from 'react-native';
import { ArtistActionRow } from '@/features/artist-profile/artist-action-row';
import { ArtistHero } from '@/features/artist-profile/artist-hero';
import { ArtistTabs } from '@/features/artist-profile/artist-tabs';
import { colors, spacing, typography } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

export interface ArtistHeaderProps {
  artist: ArtistProfileResponse;
  activeTab: string;
  sectionHeading: string | null;
  onSelectTab: (tabLabel: string) => void;
}

export function ArtistHeader({
  artist,
  activeTab,
  sectionHeading,
  onSelectTab,
}: ArtistHeaderProps) {
  return (
    <View style={styles.header}>
      <ArtistHero name={artist.name} imageKey={artist.heroImageKey} />

      <Text style={styles.monthlyListeners}>{artist.monthlyListenersLabel}</Text>

      <ArtistActionRow artist={artist} />

      <ArtistTabs tabLabels={artist.tabs} activeTab={activeTab} onSelectTab={onSelectTab} />

      {sectionHeading ? (
        <Text accessibilityRole="header" style={styles.sectionHeading}>
          {sectionHeading}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingBottom: spacing.sm,
  },
  monthlyListeners: {
    ...typography.caption,
    marginVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  sectionHeading: {
    ...typography.sectionTitle,
    marginTop: 19,
    paddingHorizontal: spacing.lg,
    color: colors.textPrimary,
  },
});
