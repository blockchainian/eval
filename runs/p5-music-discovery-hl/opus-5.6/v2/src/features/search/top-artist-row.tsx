import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { FollowButton } from '@/components/music/follow-button';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { Icon } from '@/components/ui/icon';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { TopArtistSummary } from '@/types/music';
import { openArtistProfile } from '@/utils/open-artist-profile';

interface TopArtistRowProps {
  artist: TopArtistSummary;
}

export function TopArtistRow({ artist }: TopArtistRowProps) {
  return (
    <View style={styles.row}>
      <HapticPressable
        accessibilityLabel={`Open artist ${artist.name}`}
        onPress={() => openArtistProfile(artist.slug)}
        style={styles.profileLink}
      >
        <Image
          accessible={false}
          source={IMAGE_ASSETS[artist.imageKey]}
          style={styles.avatar}
          contentFit="cover"
        />
        <View style={styles.text}>
          <View style={styles.nameLine}>
            <Text numberOfLines={1} style={styles.name}>
              {artist.name}
            </Text>
            {artist.verified && <Icon name="verified" size={12} color={colors.verifiedBlue} />}
          </View>
          <Text style={styles.subtitle}>{artist.subtitle}</Text>
        </View>
      </HapticPressable>

      <FollowButton
        artistSlug={artist.slug}
        artistName={artist.name}
        isFollowing={artist.isFollowing}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: layout.screenPadding,
  },
  profileLink: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.mediaSize,
  },
  avatar: {
    width: layout.mediaSize,
    height: layout.mediaSize,
    borderRadius: radius.pill,
  },
  text: {
    flex: 1,
    gap: 1,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  name: {
    ...typography.body,
    flexShrink: 1,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
