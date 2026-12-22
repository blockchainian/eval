import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { ActionSheetIOS, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, FollowButton } from '@/components/controls';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import type { ArtistProfileResponse, PlaybackUpdateInput } from '@/types/music';

interface ArtistHeaderProps {
  artist: ArtistProfileResponse;
  section: string;
  onChangeSection: (section: string) => void;
  onPlayback: (update: PlaybackUpdateInput) => void;
  updating: boolean;
}

export function ArtistHeader({
  artist,
  section,
  onChangeSection,
  onPlayback,
  updating,
}: ArtistHeaderProps) {
  const { activeTrackId, isPlaying, shuffleEnabled } = artist.playback;
  const preview = artist.clips[0];
  const startId = activeTrackId ?? artist.popularTracks[0]?.id;

  function openArtistMenu() {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: artist.name,
        options: [...artist.tabs, 'Cancel'],
        cancelButtonIndex: artist.tabs.length,
      },
      (index) => {
        if (artist.tabs[index]) {
          onChangeSection(artist.tabs[index]);
        }
      },
    );
  }

  return (
    <View>
      <View style={styles.hero}>
        <Image source={IMAGE_ASSETS[artist.heroImageKey]} style={StyleSheet.absoluteFill} />
        <Text accessibilityRole="header" style={styles.name}>
          {artist.name}
        </Text>
      </View>

      <Text style={styles.listeners}>{artist.monthlyListenersLabel}</Text>

      <View style={styles.controls}>
        <Button
          accessibilityLabel="Preview clip"
          hitSlop={6}
          onPress={() => Alert.alert(preview?.title ?? artist.name, preview?.durationLabel)}
        >
          <Image source={IMAGE_ASSETS[artist.clipPreviewImageKey]} style={styles.preview} />
        </Button>
        <FollowButton artist={artist} />
        <Button
          style={styles.menu}
          accessibilityLabel={`More options for ${artist.name}`}
          onPress={openArtistMenu}
        >
          <SymbolView name="ellipsis" tintColor="white" size={18} />
        </Button>

        <View style={styles.playback}>
          <Button
            style={styles.icon}
            accessibilityLabel="Shuffle"
            accessibilityState={{ selected: shuffleEnabled, disabled: updating }}
            disabled={updating}
            onPress={() => onPlayback({ shuffleEnabled: !shuffleEnabled })}
          >
            <SymbolView
              name="shuffle"
              size={22}
              tintColor={shuffleEnabled ? '#1ED860' : '#B3B3B3'}
            />
          </Button>
          <Button
            style={styles.play}
            accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            accessibilityState={{ selected: isPlaying, disabled: updating || !startId }}
            disabled={updating || !startId}
            onPress={() => onPlayback({ trackId: startId, isPlaying: !isPlaying })}
          >
            <SymbolView name={isPlaying ? 'pause.fill' : 'play.fill'} size={20} tintColor="black" />
          </Button>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabs}
      >
        {artist.tabs.map((tab) => (
          <Button
            key={tab}
            accessibilityRole="tab"
            accessibilityLabel={tab}
            accessibilityState={{ selected: tab === section }}
            onPress={() => onChangeSection(tab)}
            style={[styles.tab, tab === section && styles.selected]}
            hitSlop={5}
          >
            <Text style={[styles.label, tab === section && styles.current]}>{tab}</Text>
          </Button>
        ))}
      </ScrollView>

      <Text style={styles.heading} accessibilityRole="header">
        {section === artist.tabs[0] ? 'Popular' : section}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { width: '100%', aspectRatio: 393 / 318, justifyContent: 'flex-end' },
  name: {
    fontSize: 48,
    fontWeight: '800',
    color: 'white',
    letterSpacing: -2,
    marginLeft: 15,
    marginBottom: 9,
  },
  listeners: {
    color: '#B3B3B3',
    fontSize: 13,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
    marginHorizontal: 16,
    marginVertical: 8,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginHorizontal: 16,
    gap: 24,
  },
  preview: {
    width: 32,
    height: 40,
    borderRadius: 7,
    borderCurve: 'continuous',
    borderWidth: 2,
    borderColor: '#A8A8A8',
  },
  menu: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -10 },
  playback: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  play: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: '#1ED860',
  },
  tabs: { paddingHorizontal: 16, gap: 24 },
  tab: { paddingTop: 11, paddingBottom: 7, borderBottomWidth: 2, borderColor: 'transparent' },
  selected: { borderColor: '#1ED860' },
  label: { color: '#B3B3B3', fontSize: 16, lineHeight: 19, letterSpacing: -0.25 },
  current: { color: 'white', fontWeight: '700' },
  heading: {
    color: 'white',
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 24,
    marginHorizontal: 16,
    marginTop: 20,
    marginBottom: 8,
  },
});
