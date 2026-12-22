import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { EventRow, FollowButton, MoreButton, SaveButton } from '@/components/library-actions';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { SearchResponse, SearchResultItem, TopArtistSummary } from '@/types/music';

function ArtistRow({ artist }: { artist: TopArtistSummary }) {
  return (
    <View style={[styles.row, styles.artist]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={artist.name}
        accessibilityHint={artist.verified ? 'Opens verified artist profile' : 'Opens artist profile'}
        onPress={() => {
          void Haptics.selectionAsync();
          router.push({ pathname: '/search/artist/[slug]', params: { slug: artist.slug } });
        }}
        style={({ pressed }) => [styles.artistLink, pressed && { opacity: 0.6 }]}
      >
        <Image source={IMAGE_ASSETS[artist.imageKey]} style={[styles.cover, styles.avatar]} />
        <View style={styles.details}>
          <View style={styles.name}>
            <Text style={[styles.title, styles.bold]} numberOfLines={1}>{artist.name}</Text>
            {artist.verified && (
              <SymbolView name="checkmark.seal.fill" tintColor={colors.verifiedBlue} size={16} />
            )}
          </View>
          <Text style={styles.subtitle}>{artist.subtitle}</Text>
        </View>
      </Pressable>
      <FollowButton slug={artist.slug} following={artist.isFollowing} />
    </View>
  );
}

export function FeaturedResults({ response }: { response: SearchResponse }) {
  const { topArtist, upcomingEvent, featuring } = response;

  return (
    <>
      {topArtist && <ArtistRow artist={topArtist} />}
      {upcomingEvent && (
        <View style={styles.event}>
          <EventRow event={upcomingEvent} />
        </View>
      )}
      {featuring && (
        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.heading}>{featuring.heading}</Text>
          <FlatList
            horizontal
            keyboardShouldPersistTaps="handled"
            showsHorizontalScrollIndicator={false}
            data={featuring.items}
            contentContainerStyle={styles.carousel}
            renderItem={({ item }) => (
              <View style={styles.playlist}>
                <Image source={IMAGE_ASSETS[item.imageKey]} style={styles.artwork} />
                <Text style={styles.caption} numberOfLines={2}>{item.title}</Text>
              </View>
            )}
          />
        </View>
      )}
    </>
  );
}

export function ResultRow({ item }: { item: SearchResultItem }) {
  return (
    <View style={styles.row}>
      <Image source={IMAGE_ASSETS[item.imageKey]} style={styles.cover} />
      <View style={styles.details}>
        <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
        <Text style={styles.subtitle} numberOfLines={1}>{item.subtitle}</Text>
      </View>
      {item.hasOverflowMenu && <MoreButton item={item} slug={item.artistSlug} />}
      <SaveButton item={item} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', minHeight: 64,
    paddingLeft: 16, paddingRight: 6, paddingVertical: 8,
  },
  artist: { paddingRight: 16 },
  event: { paddingLeft: 16, paddingRight: 6 },
  artistLink: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  cover: { width: 48, height: 48, borderRadius: 3, borderCurve: 'continuous' },
  avatar: { borderRadius: 24 },
  details: { flex: 1, gap: 4, marginLeft: 12, marginRight: 6 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  title: { color: colors.textPrimary, fontSize: 16, fontWeight: '500' },
  bold: { fontWeight: '700', flexShrink: 1 },
  subtitle: { color: colors.textSecondary, fontSize: 13 },
  section: { marginTop: 14, marginBottom: 12, gap: 14 },
  heading: { marginHorizontal: 16, color: colors.textPrimary, fontSize: 20, fontWeight: '700' },
  carousel: { gap: 14, paddingHorizontal: 16 },
  playlist: { width: 114, gap: 8 },
  artwork: { width: 114, height: 114 },
  caption: { color: colors.textPrimary, fontWeight: '600', fontSize: 13 },
});
