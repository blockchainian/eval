import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowPillButton } from '@/components/ui/follow-pill-button';
import { useReducedMotionPreference } from '@/hooks/use-reduced-motion';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerLightHaptic, triggerSelectionHaptic } from '@/lib/haptics';
import { colors, radius, spacing } from '@/theme';
import type { AssetKey, PlaybackState } from '@/types/music';

interface ArtistActionBarProps {
  artistName: string;
  monthlyListenersLabel: string;
  clipPreviewImageKey: AssetKey;
  isFollowing: boolean;
  isFollowPending: boolean;
  playback: PlaybackState;
  tabs: string[];
  activeTab: string;
  onPressClipPreview: () => void;
  onPressFollow: () => void;
  onPressOverflow: () => void;
  onPressShuffle: () => void;
  onPressPlayToggle: () => void;
  onSelectTab: (tab: string) => void;
}

export function ArtistActionBar({
  artistName,
  monthlyListenersLabel,
  clipPreviewImageKey,
  isFollowing,
  isFollowPending,
  playback,
  tabs,
  activeTab,
  onPressClipPreview,
  onPressFollow,
  onPressOverflow,
  onPressShuffle,
  onPressPlayToggle,
  onSelectTab,
}: ArtistActionBarProps) {
  const reducedMotion = useReducedMotionPreference();

  function handleClipPress() {
    triggerLightHaptic();
    onPressClipPreview();
  }

  function handleShufflePress() {
    triggerSelectionHaptic();
    onPressShuffle();
  }

  function handlePlayPress() {
    triggerLightHaptic();
    onPressPlayToggle();
  }

  function handleTabPress(tab: string) {
    if (tab === activeTab) {
      return;
    }

    triggerSelectionHaptic();
    onSelectTab(tab);
  }

  return (
    <View style={styles.container}>
      <View style={styles.statsSection}>
        <Text style={styles.listenersLabel}>{monthlyListenersLabel}</Text>

        <View style={styles.controlsRow}>
          <View style={styles.leftControls}>
            <Pressable
              testID="artist-clip-preview-button"
              accessibilityRole="button"
              accessibilityLabel="Preview artist clip"
              hitSlop={{ top: 4, bottom: 4, left: 6, right: 6 }}
              onPress={handleClipPress}
              style={({ pressed }) => [
                styles.clipPreviewButton,
                pressed && styles.pressedOpacity,
              ]}
            >
              <Image
                source={IMAGE_ASSETS[clipPreviewImageKey]}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                accessible={false}
              />
            </Pressable>

            <FollowPillButton
              testID="artist-follow-button"
              isFollowing={isFollowing}
              artistName={artistName}
              disabled={isFollowPending}
              onPress={onPressFollow}
            />

            <Pressable
              testID="artist-header-overflow-button"
              accessibilityRole="button"
              accessibilityLabel={`More options for ${artistName}`}
              onPress={onPressOverflow}
              style={({ pressed }) => [
                styles.iconButton,
                pressed && styles.pressedOpacity,
              ]}
            >
              <SymbolView
                name="ellipsis"
                tintColor={colors.textSecondary}
                size={20}
              />
            </Pressable>
          </View>

          <View style={styles.rightControls}>
            <Pressable
              testID="artist-shuffle-button"
              accessibilityRole="button"
              accessibilityLabel="Toggle shuffle"
              accessibilityState={{ selected: playback.shuffleEnabled }}
              onPress={handleShufflePress}
              style={({ pressed }) => [
                styles.iconButton,
                pressed && styles.pressedOpacity,
              ]}
            >
              <SymbolView
                name="shuffle"
                tintColor={
                  playback.shuffleEnabled
                    ? colors.accent
                    : colors.textSecondary
                }
                size={22}
              />
              {playback.shuffleEnabled ? (
                <View style={styles.shuffleActiveDot} />
              ) : null}
            </Pressable>

            <Pressable
              testID="artist-play-button"
              accessibilityRole="button"
              accessibilityLabel={playback.isPlaying ? 'Pause' : 'Play'}
              accessibilityState={{ selected: playback.isPlaying }}
              onPress={handlePlayPress}
              style={({ pressed }) => [
                styles.playButton,
                pressed && !reducedMotion && styles.playButtonPressed,
              ]}
            >
              <SymbolView
                name={playback.isPlaying ? 'pause.fill' : 'play.fill'}
                tintColor={colors.artistBackground}
                size={22}
                style={!playback.isPlaying ? styles.playIconOffset : undefined}
              />
            </Pressable>
          </View>
        </View>
      </View>

      <View style={styles.tabsRow} accessibilityRole="tablist">
        {tabs.map((tab) => {
          const isActive = tab === activeTab;

          return (
            <Pressable
              key={tab}
              testID={`artist-tab-${tab.toLowerCase()}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              onPress={() => handleTabPress(tab)}
              style={styles.tabButton}
            >
              <Text
                style={[styles.tabLabel, isActive && styles.tabLabelActive]}
              >
                {tab}
              </Text>
              {isActive ? <View style={styles.tabIndicator} /> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.artistBackground,
  },
  statsSection: {
    paddingHorizontal: spacing.lg,
    paddingTop: 2,
  },
  listenersLabel: {
    fontSize: 13,
    fontWeight: '400',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  controlsRow: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  rightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  clipPreviewButton: {
    width: 34,
    height: 42,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderColor: colors.textSecondary,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shuffleActiveDot: {
    position: 'absolute',
    bottom: 4,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  playButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButtonPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.94 }],
  },
  playIconOffset: {
    marginLeft: 2,
  },
  pressedOpacity: {
    opacity: 0.7,
  },
  tabsRow: {
    marginTop: 18,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxl,
  },
  tabButton: {
    minHeight: 44,
    justifyContent: 'center',
    position: 'relative',
  },
  tabLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabLabelActive: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  tabIndicator: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 4,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
});
