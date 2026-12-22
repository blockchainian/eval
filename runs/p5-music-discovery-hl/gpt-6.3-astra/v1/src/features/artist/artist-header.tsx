import { ActionSheetIOS, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { FollowButton } from '@/components/library-controls';
import { Action } from '@/components/ui/action';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

interface ArtistHeaderProps {
  artist: ArtistProfileResponse;
  section: number;
  onSelect: (section: number) => void;
  onPlay: () => void;
  onShuffle: () => void;
}

export function ArtistHeader({ artist, section, onSelect, onPlay, onShuffle }: ArtistHeaderProps) {
  const { isPlaying, shuffleEnabled } = artist.playback;
  const preview = artist.clips[0];

  function showOptions() {
    ActionSheetIOS.showActionSheetWithOptions(
      { title: artist.name, options: [...artist.tabs, 'Cancel'], cancelButtonIndex: artist.tabs.length },
      (index) => {
        if (index < artist.tabs.length) {
          onSelect(index);
        }
      },
    );
  }

  return (
    <View>
      <View style={styles.hero}>
        <Image source={IMAGE_ASSETS[artist.heroImageKey]} style={StyleSheet.absoluteFill} />
        <Text accessibilityRole="header" adjustsFontSizeToFit numberOfLines={1} style={styles.name}>
          {artist.name}
        </Text>
      </View>
      <Text style={styles.listeners}>{artist.monthlyListenersLabel}</Text>
      <View style={styles.controls}>
        <Action
          accessibilityLabel="Preview clip"
          hitSlop={6}
          onPress={() => Alert.alert(preview.title, preview.durationLabel)}
          style={styles.preview}>
          <Image source={IMAGE_ASSETS[artist.clipPreviewImageKey]} style={styles.thumb} />
        </Action>
        <FollowButton slug={artist.slug} following={artist.isFollowing} />
        <Action accessibilityLabel="Artist options" hitSlop={12} onPress={showOptions} style={{ marginLeft: 6 }}>
          <SymbolView name="ellipsis" size={20} tintColor="white" />
        </Action>
        <View style={styles.spacer} />
        <Action
          accessibilityLabel="Shuffle"
          accessibilityState={{ selected: shuffleEnabled }}
          hitSlop={10}
          onPress={onShuffle}>
          <SymbolView name="shuffle" size={26} tintColor={shuffleEnabled ? colors.accent : colors.textSecondary} />
        </Action>
        <Action
          accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          accessibilityState={{ selected: isPlaying }}
          style={styles.play}
          onPress={onPlay}>
          <SymbolView name={isPlaying ? 'pause.fill' : 'play.fill'} size={20} tintColor="black" />
        </Action>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {artist.tabs.map((title, index) => (
          <Action
            key={title}
            accessibilityRole="tab"
            accessibilityState={{ selected: index === section }}
            hitSlop={4}
            style={[styles.tab, index === section && styles.selected]}
            onPress={() => onSelect(index)}>
            <Text style={[styles.label, index === section && styles.current]}>{title}</Text>
          </Action>
        ))}
      </ScrollView>
      {section === 0 && <Text accessibilityRole="header" style={styles.popular}>Popular</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { aspectRatio: 393 / 318, justifyContent: 'flex-end', padding: 16, paddingBottom: 9 },
  name: { color: 'white', fontSize: 48, fontWeight: '800', letterSpacing: -2 },
  listeners: {
    color: colors.textSecondary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
    lineHeight: 18,
    marginHorizontal: 16,
    marginVertical: 8,
  },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 20, paddingHorizontal: 16 },
  preview: {
    width: 32,
    height: 40,
    marginRight: 4,
    borderWidth: 2,
    borderColor: colors.textSecondary,
    borderRadius: 7,
    borderCurve: 'continuous',
    justifyContent: 'center',
    alignItems: 'center',
  },
  thumb: { width: 24, height: 32, borderRadius: 3 },
  spacer: { flex: 1 },
  play: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 48,
    height: 48,
    backgroundColor: colors.accent,
    borderRadius: 24,
  },
  tabs: { paddingHorizontal: 16, gap: 25, paddingBottom: 20 },
  tab: { paddingTop: 10, paddingBottom: 6, borderBottomWidth: 2, borderColor: 'transparent' },
  selected: { borderColor: colors.accent },
  label: { color: colors.textSecondary, fontSize: 16, lineHeight: 22, letterSpacing: -0.35 },
  current: { color: 'white', fontWeight: '700' },
  popular: {
    marginHorizontal: 16,
    marginBottom: 8,
    color: 'white',
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 24,
    letterSpacing: -0.5,
  },
});
