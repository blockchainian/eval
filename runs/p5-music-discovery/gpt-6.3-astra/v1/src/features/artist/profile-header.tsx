import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { selectionAsync } from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FollowButton } from '@/components/library-actions';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';
import type { usePlayback } from './use-playback';

type Props = {
  artist: ArtistProfileResponse;
  tab: string;
  selectTab: (tab: string) => void;
  controls: ReturnType<typeof usePlayback>;
};

export function BackButton() {
  const router = useRouter();
  const { top } = useSafeAreaInsets();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      onPress={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/search');
        }
      }}
      style={({ pressed }) => [styles.back, { top }, pressed && styles.pressed]}
    >
      <SymbolView name="chevron.left" size={23} tintColor="white" weight="bold" />
    </Pressable>
  );
}

export function ProfileHeader({ artist, tab, selectTab, controls }: Props) {
  const { shuffleEnabled, isPlaying } = artist.playback;
  const preview = artist.clips[0];

  function showOptions() {
    Alert.alert(artist.name, undefined, [
      { text: 'Share', onPress: () => {
        void Share.share({ message: artist.name, url: `p5music://search/artist/${artist.slug}` });
      } },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return (
    <>
      <View style={styles.hero}>
        <Image source={IMAGE_ASSETS[artist.heroImageKey]} style={StyleSheet.absoluteFill} />
        <LinearGradient
          colors={['transparent', '#111111']}
          style={StyleSheet.absoluteFill}
          locations={[0.56, 1]}
        />
        <BackButton />
        <Text accessibilityRole="header" style={styles.name}>{artist.name}</Text>
      </View>
      <Text style={styles.listeners}>{artist.monthlyListenersLabel}</Text>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Preview clip"
          hitSlop={6}
          onPress={() => Alert.alert(preview.title, preview.durationLabel)}
          style={({ pressed }) => [styles.frame, pressed && styles.pressed]}
        >
          <Image source={IMAGE_ASSETS[artist.clipPreviewImageKey]} style={styles.clip} />
        </Pressable>
        <FollowButton slug={artist.slug} following={artist.isFollowing} compact />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Artist options"
          onPress={showOptions}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <SymbolView name="ellipsis" size={22} tintColor={colors.textSecondary} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Shuffle"
          accessibilityState={{ selected: shuffleEnabled, disabled: controls.isPending }}
          disabled={controls.isPending}
          onPress={controls.toggleShuffle}
          style={({ pressed }) => [styles.button, styles.shuffle, pressed && styles.pressed]}
        >
          <SymbolView name="shuffle" size={24} tintColor={shuffleEnabled ? '#1ED860' : colors.textSecondary} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
          accessibilityState={{ disabled: controls.isPending }}
          disabled={controls.isPending}
          onPress={() => controls.toggleTrack()}
          style={({ pressed }) => [styles.play, pressed && styles.pressed]}
        >
          <SymbolView name={isPlaying ? 'pause.fill' : 'play.fill'} size={22} tintColor="black" />
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {artist.tabs.map((label) => (
          <Pressable
            key={label}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: tab === label }}
            style={({ pressed }) => [styles.tab, tab === label && styles.active, pressed && styles.pressed]}
            onPress={() => {
              void selectionAsync();
              selectTab(label);
            }}
          >
            <Text style={[styles.label, tab === label && styles.selected]}>{label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {tab === artist.tabs[0] && <Text accessibilityRole="header" style={styles.heading}>Popular</Text>}
    </>
  );
}

const styles = StyleSheet.create({
  hero: { minHeight: 318, justifyContent: 'flex-end', paddingHorizontal: 16, paddingTop: 110 },
  name: { color: 'white', fontSize: 52, fontWeight: '900', letterSpacing: -1.5 },
  listeners: { color: colors.textSecondary, fontSize: 14, fontVariant: ['tabular-nums'], marginHorizontal: 16, marginTop: 8 },
  actions: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, marginVertical: 14, gap: 10 },
  frame: { borderColor: '#888', borderWidth: 2, padding: 2, borderRadius: 6, borderCurve: 'continuous', marginRight: 8 },
  clip: { width: 24, height: 32, borderRadius: 3, borderCurve: 'continuous' },
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  back: {
    position: 'absolute', left: 8, width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
    shadowColor: 'black', shadowOpacity: 0.6, shadowRadius: 4, shadowOffset: { width: 0, height: 1 },
  },
  shuffle: { marginLeft: 'auto' },
  play: { backgroundColor: '#1ED860', width: 49, height: 49, borderRadius: 25, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  tabs: { flexGrow: 1, gap: 24, paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#444' },
  tab: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderColor: 'transparent' },
  active: { borderColor: '#1ED860' },
  label: { fontSize: 14, fontWeight: '500', color: colors.textSecondary },
  selected: { fontWeight: '700', color: 'white' },
  heading: { fontSize: 20, fontWeight: '700', color: 'white', marginHorizontal: 16, marginTop: 20, marginBottom: 8 },
});
