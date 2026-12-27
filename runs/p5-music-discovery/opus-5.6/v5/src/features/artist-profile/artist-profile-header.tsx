import type { ReactNode } from 'react';
import { ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as Linking from 'expo-linking';
import { SymbolView } from 'expo-symbols';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { FollowButton } from '@/components/music/follow-button';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IconButton } from '@/components/ui/icon-button';
import { previewArtistClip } from '@/features/artist-profile/preview-artist-clip';
import { useArtistFollow } from '@/hooks/use-artist-follow';
import { showActionMenu } from '@/lib/action-menu';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

export interface ArtistProfileHeaderProps {
  artist: ArtistProfileResponse;
  backButton: ReactNode;
  selectedTab: string;
  onSelectTab: (tab: string) => void;
  onTogglePlayback: () => void;
  onToggleShuffle: () => void;
}

export function ArtistProfileHeader({
  artist,
  backButton,
  selectedTab,
  onSelectTab,
  onTogglePlayback,
  onToggleShuffle,
}: ArtistProfileHeaderProps) {
  return (
    <View>
      <View style={styles.hero}>
        <Image
          source={IMAGE_ASSETS[artist.heroImageKey]}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.25)']}
          style={styles.heroGradient}
        />
        <Text
          accessibilityRole="header"
          adjustsFontSizeToFit
          numberOfLines={1}
          style={styles.name}
        >
          {artist.name}
        </Text>
        {backButton}
      </View>

      <Text style={styles.listeners}>{artist.monthlyListenersLabel}</Text>

      <ArtistActions
        artist={artist}
        onTogglePlayback={onTogglePlayback}
        onToggleShuffle={onToggleShuffle}
      />

      <ScrollView
        horizontal
        accessibilityRole="tablist"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabs}
      >
        {artist.tabs.map((tab) => (
          <ArtistTab
            key={tab}
            label={tab}
            isSelected={tab === selectedTab}
            onPress={() => onSelectTab(tab)}
          />
        ))}
      </ScrollView>

      {selectedTab === 'Music' ? (
        <Text accessibilityRole="header" style={styles.sectionHeading}>
          Popular
        </Text>
      ) : null}
    </View>
  );
}

function ArtistActions({
  artist,
  onTogglePlayback,
  onToggleShuffle,
}: Pick<
  ArtistProfileHeaderProps,
  'artist' | 'onTogglePlayback' | 'onToggleShuffle'
>) {
  const { setArtistFollowing } = useArtistFollow(artist.slug);
  const { isPlaying, shuffleEnabled } = artist.playback;
  const previewClip = artist.clips[0];

  const showArtistMenu = () => {
    showActionMenu(artist.name, [
      {
        label: artist.isFollowing ? 'Unfollow' : 'Follow',
        onSelect: () => setArtistFollowing(!artist.isFollowing),
      },
      {
        label: 'Share',
        onSelect: () =>
          void Share.share({
            message: artist.name,
            url: Linking.createURL(`/search/artist/${artist.slug}`),
          }),
      },
    ]);
  };

  return (
    <View style={styles.actions}>
      {previewClip ? (
        <HapticPressable
          accessibilityLabel={`Preview clip, ${previewClip.title}`}
          hitSlop={6}
          onPress={() => previewArtistClip(previewClip)}
          style={styles.clipButton}
        >
          <Image
            source={IMAGE_ASSETS[artist.clipPreviewImageKey]}
            style={styles.clipThumbnail}
          />
        </HapticPressable>
      ) : null}

      <FollowButton
        artistSlug={artist.slug}
        artistName={artist.name}
        isFollowing={artist.isFollowing}
      />

      <View style={styles.menuButton}>
        <IconButton
          symbolName="ellipsis"
          symbolSize={21}
          color={colors.textPrimary}
          accessibilityLabel={`More options for ${artist.name}`}
          onPress={showArtistMenu}
        />
      </View>

      <View style={styles.playbackControls}>
        <IconButton
          symbolName="shuffle"
          symbolSize={27}
          color={shuffleEnabled ? colors.accent : colors.textSecondary}
          accessibilityLabel="Shuffle"
          accessibilityState={{ selected: shuffleEnabled }}
          onPress={onToggleShuffle}
        />

        <HapticPressable
          accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          onPress={onTogglePlayback}
          style={styles.playButton}
        >
          <SymbolView
            name={isPlaying ? 'pause.fill' : 'play.fill'}
            size={20}
            tintColor={colors.textOnLight}
          />
        </HapticPressable>
      </View>
    </View>
  );
}

interface ArtistTabProps {
  label: string;
  isSelected: boolean;
  onPress: () => void;
}

function ArtistTab({ label, isSelected, onPress }: ArtistTabProps) {
  const isMotionReduced = useReducedMotion();

  return (
    <HapticPressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isSelected }}
      onPress={onPress}
      style={styles.tab}
    >
      <Text style={[styles.tabLabel, isSelected && styles.selectedTabLabel]}>
        {label}
      </Text>
      <Animated.View
        style={[
          styles.tabIndicator,
          {
            opacity: isSelected ? 1 : 0,
            transform: [{ scaleX: isSelected ? 1 : 0.5 }],
            transitionProperty: ['opacity', 'transform'],
            transitionDuration: isMotionReduced ? 0 : 180,
          },
        ]}
      />
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  hero: {
    width: '100%',
    aspectRatio: 393 / 318,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingBottom: 9,
  },
  heroGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '40%',
  },
  name: {
    ...typography.heroTitle,
    color: colors.textPrimary,
  },
  listeners: {
    ...typography.caption,
    paddingTop: 10,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.lg,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.lg,
  },
  clipButton: {
    marginRight: spacing.xxl,
  },
  clipThumbnail: {
    width: 32,
    height: 40,
    borderWidth: 2,
    borderColor: '#A8A8A8',
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  menuButton: {
    marginLeft: spacing.md,
  },
  playbackControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginLeft: 'auto',
  },
  playButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    backgroundColor: colors.accent,
  },
  tabs: {
    paddingHorizontal: spacing.xs,
  },
  tab: {
    minHeight: 44,
    paddingTop: 11,
    paddingBottom: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  tabLabel: {
    ...typography.body,
    paddingBottom: spacing.sm,
    color: colors.textSecondary,
  },
  selectedTabLabel: {
    fontWeight: '700',
    letterSpacing: -0.5,
    color: colors.textPrimary,
  },
  tabIndicator: {
    height: 2,
    backgroundColor: colors.accent,
  },
  sectionHeading: {
    ...typography.sectionTitle,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.lg,
    color: colors.textPrimary,
  },
});
