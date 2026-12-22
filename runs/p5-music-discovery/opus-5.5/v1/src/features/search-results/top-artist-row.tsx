import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowButton } from '@/components/ui/follow-button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, spacing, typography } from '@/theme';
import type { TopArtistSummary } from '@/types/music';

export interface TopArtistRowProps {
  artist: TopArtistSummary;
  onOpen: (artist: TopArtistSummary) => void;
  onToggleFollow: (artist: TopArtistSummary) => void;
}

export function TopArtistRow({ artist, onOpen, onToggleFollow }: TopArtistRowProps) {
  return (
    <View style={styles.row}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`${artist.name}${artist.verified ? ', verified' : ''}, ${artist.subtitle}`}
        accessibilityHint="Opens artist profile"
        onPress={() => onOpen(artist)}
        style={styles.main}
      >
        <Image
          source={IMAGE_ASSETS[artist.imageKey]}
          contentFit="cover"
          accessible={false}
          style={styles.avatar}
        />
        <View style={styles.text}>
          <View style={styles.nameLine}>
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
          <Text style={styles.subtitle} numberOfLines={1}>
            {artist.subtitle}
          </Text>
        </View>
      </PressableScale>
      <FollowButton
        isFollowing={artist.isFollowing}
        artistName={artist.name}
        onPress={() => onToggleFollow(artist)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: spacing.lg,
    gap: spacing.md,
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  name: {
    ...typography.rowTitle,
    fontWeight: '700',
    color: colors.textPrimary,
    flexShrink: 1,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
