import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ActionSheetIOS, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, EventRow, FollowButton, SaveButton } from '@/components/controls';
import { useSaveItem } from '@/lib/api/library';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import type { SearchResponse, SearchResultItem } from '@/types/music';

function showArtist(slug: string) {
  router.push({ pathname: '/search/artist/[slug]', params: { slug } });
}

export function SearchHighlights({ topArtist, upcomingEvent, featuring }: SearchResponse) {
  return (
    <>
      {topArtist && (
        <View style={styles.row}>
          <Button
            style={styles.artist}
            accessibilityLabel={topArtist.name}
            onPress={() => showArtist(topArtist.slug)}
          >
            <Image
              source={IMAGE_ASSETS[topArtist.imageKey]}
              style={[styles.cover, { borderRadius: 24 }]}
            />
            <View style={styles.details}>
              <View style={styles.name}>
                <Text style={styles.title}>{topArtist.name}</Text>
                {topArtist.verified && (
                  <SymbolView name="checkmark.seal.fill" size={12} tintColor="#1978F4" />
                )}
              </View>
              <Text style={styles.subtitle}>{topArtist.subtitle}</Text>
            </View>
          </Button>
          <FollowButton artist={topArtist} />
        </View>
      )}
      {upcomingEvent && <EventRow event={upcomingEvent} />}
      {featuring && (
        <>
          <Text style={styles.heading}>{featuring.heading}</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.playlists}
          >
            {featuring.items.map((playlist) => (
              <View key={playlist.id} style={styles.playlist}>
                <Image source={IMAGE_ASSETS[playlist.imageKey]} style={styles.art} />
                <Text numberOfLines={2} style={styles.caption}>
                  {playlist.title}
                </Text>
              </View>
            ))}
          </ScrollView>
        </>
      )}
    </>
  );
}

export function ResultRow({ result }: { result: SearchResultItem }) {
  const saveItem = useSaveItem();

  function openMenu() {
    const action = result.isSaved ? 'Remove from Library' : 'Save to Library';
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: result.title,
        options: [action, 'Go to Artist', 'Cancel'],
        cancelButtonIndex: 2,
      },
      (index) => {
        if (index === 0) {
          saveItem(result.id, !result.isSaved);
        } else if (index === 1) {
          showArtist(result.artistSlug);
        }
      },
    );
  }

  return (
    <View style={styles.row}>
      <Image source={IMAGE_ASSETS[result.imageKey]} style={styles.cover} />
      <View style={styles.details}>
        <Text style={styles.title}>{result.title}</Text>
        <Text style={styles.subtitle}>{result.subtitle}</Text>
      </View>
      {result.hasOverflowMenu && (
        <Button
          style={styles.more}
          accessibilityLabel={`More options for ${result.title}`}
          onPress={openMenu}
        >
          <SymbolView name="ellipsis" size={18} tintColor="#bcbabc" />
        </Button>
      )}
      <SaveButton entry={result} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingHorizontal: 16 },
  artist: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  name: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cover: { width: 48, height: 48, borderRadius: 3, borderCurve: 'continuous' },
  details: { flex: 1, marginLeft: 12, gap: 3 },
  title: { color: 'white', fontSize: 16 },
  subtitle: { color: '#bcbabc', fontSize: 13 },
  heading: {
    color: 'white',
    fontSize: 20,
    letterSpacing: -0.6,
    fontWeight: '700',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 12,
  },
  playlists: { gap: 16, paddingHorizontal: 16, paddingBottom: 12 },
  playlist: { width: 113, gap: 8 },
  art: { width: 113, height: 113 },
  caption: {
    color: 'white',
    fontWeight: '700',
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: -0.35,
  },
  more: { width: 44, height: 44, marginRight: -3, alignItems: 'center', justifyContent: 'center' },
});
