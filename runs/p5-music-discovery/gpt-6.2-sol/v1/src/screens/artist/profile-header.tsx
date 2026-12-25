import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FollowButton, IconButton } from '@/components/ui/music-actions';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { ArtistClip, ArtistProfileResponse } from '@/types/music';

export const ARTIST_BACKGROUND = '#111111';

export function showClipPreview(clip: ArtistClip) {
  Alert.alert(clip.title, clip.durationLabel);
}

interface ProfileHeaderProps {
  artist: ArtistProfileResponse;
  activeTab: string;
  followPending: boolean;
  playbackPending: boolean;
  onBack: () => void;
  onFollow: () => void;
  onMenu: () => void;
  onSelectTab: (tab: string) => void;
  onShuffle: () => void;
  onTogglePlayback: () => void;
}

export function ProfileHeader({
  artist,
  activeTab,
  followPending,
  playbackPending,
  onBack,
  onFollow,
  onMenu,
  onSelectTab,
  onShuffle,
  onTogglePlayback,
}: ProfileHeaderProps) {
  const { top } = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const previewClip = artist.clips[0];
  const { isPlaying, shuffleEnabled } = artist.playback;

  return (
    <>
      <View style={[styles.hero, { paddingTop: top + 44 }]}>
        <Image
          source={IMAGE_ASSETS[artist.heroImageKey]}
          style={StyleSheet.absoluteFill}
          transition={reducedMotion ? 0 : 120}
        />
        <LinearGradient
          colors={['transparent', ARTIST_BACKGROUND]}
          style={styles.heroScrim}
          pointerEvents="none"
        />
        <View style={[styles.backButton, { top }]}>
          <IconButton name="chevron.left" label="Back" color={colors.textPrimary} size={22} onPress={onBack} />
        </View>
        <Text accessibilityRole="header" style={styles.artistName}>
          {artist.name}
        </Text>
      </View>

      <Text style={styles.monthlyListeners}>{artist.monthlyListenersLabel}</Text>
      <View style={styles.actions}>
        <View style={styles.actionCluster}>
          {previewClip && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Preview clip"
              onPress={() => showClipPreview(previewClip)}
              style={({ pressed }) => [styles.clipTarget, pressed && styles.pressed]}
            >
              <View style={styles.clipFrame}>
                <Image source={IMAGE_ASSETS[artist.clipPreviewImageKey]} style={styles.clipThumbnail} />
              </View>
            </Pressable>
          )}
          <FollowButton isFollowing={artist.isFollowing} onPress={onFollow} disabled={followPending} />
          <IconButton
            name="ellipsis"
            label={`More options for ${artist.name}`}
            disabled={followPending}
            onPress={onMenu}
          />
        </View>

        <View style={styles.actionCluster}>
          <IconButton
            name="shuffle"
            label="Shuffle"
            selected={shuffleEnabled}
            color={shuffleEnabled ? colors.accent : colors.textSecondary}
            disabled={playbackPending}
            onPress={onShuffle}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            accessibilityState={{ disabled: playbackPending }}
            disabled={playbackPending}
            onPress={onTogglePlayback}
            style={({ pressed }) => [styles.playButton, pressed && styles.pressed]}
          >
            <SymbolView name={isPlaying ? 'pause.fill' : 'play.fill'} tintColor="#000000" size={23} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabs}
      >
        {artist.tabs.map((tab) => {
          const selected = tab === activeTab;
          return (
            <Pressable
              key={tab}
              accessibilityRole="tab"
              accessibilityLabel={tab}
              accessibilityState={{ selected }}
              onPress={() => onSelectTab(tab)}
              style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
            >
              <Text style={[styles.tabLabel, selected && styles.activeTabLabel]}>{tab}</Text>
              {selected && <View pointerEvents="none" style={styles.activeUnderline} />}
            </Pressable>
          );
        })}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  hero: {
    minHeight: 318,
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  heroScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '49%',
  },
  backButton: {
    position: 'absolute',
    left: 4,
  },
  artistName: {
    color: colors.textPrimary,
    fontSize: 52,
    fontWeight: '800',
    letterSpacing: -0.9,
  },
  monthlyListeners: {
    color: colors.textSecondary,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    marginTop: 8,
    marginHorizontal: 16,
  },
  actions: {
    minHeight: 49,
    marginTop: 10,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    columnGap: 8,
    flexWrap: 'wrap',
    rowGap: 4,
  },
  actionCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  clipTarget: {
    width: 44,
    height: 44,
    justifyContent: 'center',
  },
  clipFrame: {
    width: 32,
    height: 40,
    borderRadius: 5,
    borderCurve: 'continuous',
    borderWidth: 2,
    borderColor: colors.textSecondary,
    padding: 2,
  },
  clipThumbnail: {
    width: 24,
    height: 32,
    borderRadius: 2,
    borderCurve: 'continuous',
  },
  playButton: {
    width: 49,
    height: 49,
    borderRadius: 25,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  tabs: {
    gap: 20,
    paddingHorizontal: 16,
    marginTop: 6,
  },
  tab: {
    minWidth: 44,
    minHeight: 44,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabLabel: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  activeTabLabel: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  activeUnderline: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    backgroundColor: colors.accent,
    borderRadius: 2,
    borderCurve: 'continuous',
  },
  pressed: {
    opacity: 0.74,
  },
});
