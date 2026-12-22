import { useState } from 'react';
import { Alert, FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CatalogRow, EventRow, FollowButton, openMenu } from '@/components/ui/catalog-row';
import { Artwork, Feedback, Heading, Icon, IconButton, Tap } from '@/components/ui/music-ui';
import { fetchArtistProfile } from '@/lib/api/client';
import { useCatalogActions } from '@/screens/catalog-actions';
import { colors } from '@/theme';
import type { ArtistClip, ArtistEventItem, ArtistMerchItem, ArtistPopularTrack, ArtistProfileResponse } from '@/types/music';

type ProfileRow =
  | { kind: 'track'; item: ArtistPopularTrack }
  | { kind: 'clip'; item: ArtistClip }
  | { kind: 'event'; item: ArtistEventItem }
  | { kind: 'merch'; item: ArtistMerchItem };

function getRows(artist: ArtistProfileResponse, tab: string): ProfileRow[] {
  switch (tab) {
    case 'Clips': return artist.clips.map((item) => ({ kind: 'clip', item }));
    case 'Events': return artist.events.map((item) => ({ kind: 'event', item }));
    case 'Merch': return artist.merch.map((item) => ({ kind: 'merch', item }));
    default: return artist.popularTracks.map((item) => ({ kind: 'track', item }));
  }
}

function ArtistHeader({ artist, tab, onTab, onBack, actions }: {
  artist: ArtistProfileResponse;
  tab: string;
  onTab: (tab: string) => void;
  onBack: () => void;
  actions: ReturnType<typeof useCatalogActions>;
}) {
  const { top } = useSafeAreaInsets();
  const { playback } = artist;
  const trackId = playback.activeTrackId ?? artist.popularTracks[0]?.id;
  const clip = artist.clips[0];
  const followLabel = artist.isFollowing ? 'Unfollow' : 'Follow';
  const follow = () => actions.follow.mutate({ slug: artist.slug, following: !artist.isFollowing });

  return (
    <>
      <View style={[styles.hero, { paddingTop: top + 52 }]}>
        <Artwork imageKey={artist.heroImageKey} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={['#00000070', 'transparent', '#111111']} locations={[0, 0.44, 1]} style={StyleSheet.absoluteFill} />
        <View style={[styles.back, { top }]}>
          <IconButton label="Back" name="chevron.left" onPress={onBack} />
        </View>
        <Heading style={styles.name}>{artist.name}</Heading>
      </View>
      <View style={styles.info}>
        <Text style={styles.listeners}>{artist.monthlyListenersLabel}</Text>
        <View style={styles.controls}>
          <Tap haptic accessibilityLabel="Preview clip" disabled={!clip} accessibilityState={{ disabled: !clip }}
            onPress={() => clip && Alert.alert(clip.title, clip.durationLabel)} style={styles.clipTarget}>
            <View style={styles.clipFrame}>
              <Artwork imageKey={artist.clipPreviewImageKey} style={styles.clipImage} />
            </View>
          </Tap>
          <FollowButton following={artist.isFollowing} onPress={follow} disabled={actions.follow.isPending} />
          <IconButton label="Artist options" name="ellipsis" disabled={actions.follow.isPending}
            onPress={() => openMenu([{ label: followLabel, onPress: follow }])} />
          <View style={styles.spacer} />
          <IconButton label="Shuffle" name="shuffle" selected={playback.shuffleEnabled} disabled={actions.playback.isPending}
            color={playback.shuffleEnabled ? colors.accent : colors.textSecondary}
            onPress={() => actions.playback.mutate({ shuffleEnabled: !playback.shuffleEnabled })} />
          <Tap haptic accessibilityLabel={playback.isPlaying ? 'Pause' : 'Play'} disabled={!trackId || actions.playback.isPending}
            accessibilityState={{ disabled: !trackId || actions.playback.isPending }}
            onPress={() => actions.playback.mutate({ trackId, isPlaying: !playback.isPlaying })} style={styles.play}>
            <Icon name={playback.isPlaying ? 'pause.fill' : 'play.fill'} color="#000" size={23} />
          </Tap>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        {artist.tabs.map((label) => (
          <Tap key={label} haptic accessibilityRole="tab" accessibilityState={{ selected: label === tab }}
            onPress={() => onTab(label)} style={styles.tab}>
            <Text style={[styles.tabText, label === tab && styles.activeTab]}>{label}</Text>
            {label === tab && <View style={styles.underline} />}
          </Tap>
        ))}
      </ScrollView>
      {tab === 'Music' && <Heading style={styles.popular}>Popular</Heading>}
    </>
  );
}

export default function ArtistProfile({ slug, onBack }: { slug: string; onBack: () => void }) {
  const [selectedTab, setSelectedTab] = useState<string>();
  const { top } = useSafeAreaInsets();
  const profile = useQuery({ queryKey: ['artist', slug], queryFn: () => fetchArtistProfile(slug) });
  const actions = useCatalogActions();
  const artist = profile.data;

  if (!artist) {
    return (
      <View style={[styles.screen, { paddingTop: top }]}>
        <View style={styles.errorBack}><IconButton label="Back" name="chevron.left" onPress={onBack} /></View>
        <Feedback loading={profile.isPending} message="Unable to load artist." retry={profile.isError ? profile.refetch : undefined} />
      </View>
    );
  }

  const tab = selectedTab ?? artist.tabs[0];
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.list}
      data={getRows(artist, tab)}
      keyExtractor={({ item }) => item.id}
      ListHeaderComponent={<ArtistHeader artist={artist} tab={tab} onTab={setSelectedTab} onBack={onBack} actions={actions} />}
      renderItem={({ item: row }) => {
        const { item } = row;
        if (row.kind === 'event') {
          return <EventRow event={row.item} disabled={actions.save.isPending}
            onSave={() => actions.save.mutate({ id: row.item.id, saved: !row.item.isSaved })} />;
        }
        if (row.kind === 'track') {
          const { id, title, imageKey, rank, playCountDisplay, hasVideo, isSaved } = row.item;
          const active = artist.playback.isPlaying && artist.playback.activeTrackId === id;
          return (
            <CatalogRow title={title} subtitle={playCountDisplay} video={hasVideo} numeric active={active}
              disabled={actions.playback.isPending} onPress={() => actions.playback.mutate({ trackId: id, isPlaying: !active })}
              leading={<View style={styles.rankedCover}><Text style={styles.rank}>{rank}</Text>
                <Artwork imageKey={imageKey} style={styles.cover} /></View>}
              actions={<IconButton label={`More options for ${title}`} name="ellipsis" disabled={actions.save.isPending}
                onPress={() => openMenu([{
                  label: isSaved ? 'Remove from Library' : 'Save to Library',
                  onPress: () => actions.save.mutate({ id, saved: !isSaved }),
                }])} />} />
          );
        }
        const subtitle = row.kind === 'clip' ? row.item.durationLabel : row.item.priceDisplay;
        return <CatalogRow title={item.title} subtitle={subtitle}
          leading={<Artwork imageKey={row.item.imageKey} style={styles.cover} />}
          onPress={row.kind === 'clip' ? () => Alert.alert(item.title, subtitle) : undefined} />;
      }}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#111111' },
  list: { paddingBottom: 92 },
  hero: { minHeight: 318, justifyContent: 'flex-end', paddingHorizontal: 16, paddingBottom: 7 },
  back: { position: 'absolute', left: 8, backgroundColor: '#11111170', borderRadius: 22, borderCurve: 'continuous' },
  errorBack: { alignSelf: 'flex-start', marginLeft: 8 },
  name: { fontSize: 52, fontWeight: '800', letterSpacing: -1.4 },
  info: { paddingHorizontal: 16, paddingTop: 8, gap: 8 },
  listeners: { color: colors.textSecondary, fontSize: 14, fontVariant: ['tabular-nums'] },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  clipTarget: { width: 44, height: 44, justifyContent: 'center' },
  clipFrame: { width: 32, height: 40, borderWidth: 2, borderColor: '#777', borderRadius: 5, borderCurve: 'continuous', padding: 2 },
  clipImage: { width: 24, height: 32, borderRadius: 2, borderCurve: 'continuous' },
  spacer: { flex: 1 },
  play: { width: 49, height: 49, borderRadius: 25, borderCurve: 'continuous', backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  tabs: { paddingHorizontal: 16, gap: 22, marginTop: 8 },
  tab: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  tabText: { color: colors.textSecondary, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  activeTab: { color: '#FFF', fontWeight: '700' },
  underline: { height: 3, position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.accent },
  popular: { paddingHorizontal: 16, marginTop: 16, marginBottom: 4 },
  rankedCover: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rank: { minWidth: 18, textAlign: 'center', color: '#FFF', fontSize: 15 },
  cover: { width: 48, height: 48, borderRadius: 3, borderCurve: 'continuous' },
});
