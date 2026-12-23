import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { FollowButton } from '@/components/music/follow-button';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing } from '@/theme';
import type { TopArtistSummary } from '@/types/music';

interface TopArtistRowProps {
  artist: TopArtistSummary;
}

export function TopArtistRow({ artist }: TopArtistRowProps) {
  return (
    <View style={styles.row}>
      <PressableFeedback
        accessibilityLabel={`Open ${artist.name} profile`}
        onPress={() => {
          router.push({
            pathname: '/search/artist/[slug]',
            params: { slug: artist.slug },
          });
        }}
        style={styles.artistLink}
      >
        <Image
          source={IMAGE_ASSETS[artist.imageKey]}
          style={styles.avatar}
          contentFit="cover"
        />

        <View style={styles.artistText}>
          <View style={styles.nameRow}>
            <Text numberOfLines={1} style={styles.name}>
              {artist.name}
            </Text>
            {artist.verified ? (
              <SymbolView
                name="checkmark.seal.fill"
                type="palette"
                colors={[colors.textPrimary, colors.verifiedBlue]}
                size={16}
              />
            ) : null}
          </View>
          <Text numberOfLines={1} style={styles.subtitle}>
            {artist.subtitle}
          </Text>
        </View>
      </PressableFeedback>

      <FollowButton
        artistName={artist.name}
        artistSlug={artist.slug}
        isFollowing={artist.isFollowing}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  artistLink: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  artistText: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  name: {
    flexShrink: 1,
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
  },
});
