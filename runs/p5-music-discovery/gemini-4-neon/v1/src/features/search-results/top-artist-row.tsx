import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowPillButton } from '@/components/ui/follow-pill-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerSelectionHaptic } from '@/lib/haptics';
import { colors, spacing, typography } from '@/theme';
import type { TopArtistSummary } from '@/types/music';

export interface TopArtistRowProps {
  artist: TopArtistSummary;
  onPressArtist: (slug: string) => void;
  onToggleFollow: (slug: string) => void;
  isFollowPending?: boolean;
}

export function TopArtistRow({
  artist,
  onPressArtist,
  onToggleFollow,
  isFollowPending = false,
}: TopArtistRowProps) {
  return (
    <View style={styles.row}>
      <Pressable
        testID={`top-artist-row-${artist.slug}`}
        accessibilityRole="button"
        accessibilityLabel={`${artist.name}, ${artist.subtitle}`}
        onPress={() => {
          triggerSelectionHaptic();
          onPressArtist(artist.slug);
        }}
        style={({ pressed }) => [styles.mainArea, pressed && styles.pressed]}
      >
        <Image
          source={IMAGE_ASSETS[artist.imageKey]}
          style={styles.avatar}
          contentFit="cover"
          transition={120}
        />
        <View style={styles.textColumn}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {artist.name}
            </Text>
            {artist.verified ? (
              <SymbolView
                name="checkmark.seal.fill"
                tintColor={colors.verifiedBlue}
                size={15}
              />
            ) : null}
          </View>
          <Text style={styles.subtitle} numberOfLines={1}>
            {artist.subtitle}
          </Text>
        </View>
      </Pressable>

      <FollowPillButton
        testID={`top-artist-follow-${artist.slug}`}
        isFollowing={artist.isFollowing}
        artistName={artist.name}
        disabled={isFollowPending}
        onPress={() => onToggleFollow(artist.slug)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    minHeight: 64,
    paddingVertical: 8,
    gap: spacing.md,
  },
  mainArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surface,
  },
  textColumn: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  name: {
    ...typography.rowTitle,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  pressed: {
    opacity: 0.72,
  },
});
