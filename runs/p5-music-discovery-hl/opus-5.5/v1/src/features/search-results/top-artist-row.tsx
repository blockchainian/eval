import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowButton } from '@/components/ui/follow-button';
import { Tappable } from '@/components/ui/tappable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, sizes, spacing, typography } from '@/theme';
import type { TopArtistSummary } from '@/types/music';

export interface TopArtistRowProps {
  artist: TopArtistSummary;
  onOpen: () => void;
  onToggleFollow: () => void;
}

export function TopArtistRow({ artist, onOpen, onToggleFollow }: TopArtistRowProps) {
  return (
    <View style={styles.row}>
      <Tappable
        testID="top-artist-row"
        accessibilityRole="button"
        accessibilityLabel={`${artist.name}, ${artist.subtitle}${artist.verified ? ', verified' : ''}`}
        hitSlop={0}
        onPress={onOpen}
        style={styles.main}
      >
        <Image
          source={IMAGE_ASSETS[artist.imageKey]}
          style={styles.avatar}
          contentFit="cover"
          accessible={false}
        />
        <View style={styles.text}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {artist.name}
            </Text>
            {artist.verified ? (
              <SymbolView
                name="checkmark.seal.fill"
                tintColor={colors.verifiedBlue}
                size={16}
              />
            ) : null}
          </View>
          <Text style={styles.subtitle}>{artist.subtitle}</Text>
        </View>
      </Tappable>
      <FollowButton
        testID="follow-button"
        artistName={artist.name}
        isFollowing={artist.isFollowing}
        onPress={onToggleFollow}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: sizes.touchTarget,
  },
  avatar: {
    width: sizes.artwork,
    height: sizes.artwork,
    borderRadius: sizes.artwork / 2,
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  name: {
    ...typography.rowTitle,
    color: colors.textPrimary,
    flexShrink: 1,
  },
  subtitle: {
    ...typography.bodyRegular,
    color: colors.textSecondary,
  },
});
