import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowButton } from '@/components/ui/follow-button';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { TopArtistSummary } from '@/types/music';

interface TopArtistRowProps {
  artist: TopArtistSummary;
  onOpenArtist: () => void;
  onToggleFollow: () => void;
}

export function TopArtistRow({ artist, onOpenArtist, onToggleFollow }: TopArtistRowProps) {
  return (
    <View style={styles.row}>
      <HapticPressable
        accessibilityLabel={`${artist.name}, ${artist.subtitle}${artist.verified ? ', verified' : ''}`}
        onPress={onOpenArtist}
        style={styles.artistLink}
      >
        <Image source={IMAGE_ASSETS[artist.imageKey]} style={styles.avatar} contentFit="cover" />
        <View style={styles.text}>
          <View style={styles.nameLine}>
            <Text style={styles.name} numberOfLines={1}>
              {artist.name}
            </Text>
            {artist.verified ? (
              <SymbolView name="checkmark.seal.fill" tintColor={colors.verifiedBlue} size={16} />
            ) : null}
          </View>
          <Text style={styles.subtitle} numberOfLines={1}>
            {artist.subtitle}
          </Text>
        </View>
      </HapticPressable>

      <FollowButton
        artistName={artist.name}
        isFollowing={artist.isFollowing}
        width={73}
        height={35}
        onPress={onToggleFollow}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
  },
  artistLink: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
    gap: 4,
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
