import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { FollowButton, SaveButton, TrackMenu } from '@/components/library-controls';
import { Action } from '@/components/ui/action';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { FeaturingSection, SearchResponse, SearchResultItem } from '@/types/music';

function Description({ title, subtitle, verified }: {
  title: string;
  subtitle: string;
  verified?: boolean;
}) {
  return (
    <View style={styles.description}>
      <View style={styles.name}>
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        {verified && <SymbolView name="checkmark.seal.fill" size={12} tintColor={colors.verifiedBlue} />}
      </View>
      <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>
    </View>
  );
}

function Featuring({ section }: { section: FeaturingSection }) {
  const { width } = useWindowDimensions();
  const cardWidth = (width - 54) / 3;

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>{section.heading}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.cards}
        keyboardShouldPersistTaps="handled"
      >
        {section.items.map(item => (
          <View key={item.id} style={{ width: cardWidth }}>
            <Image source={IMAGE_ASSETS[item.imageKey]} style={styles.artwork} />
            <Text style={styles.caption} numberOfLines={2}>{item.title}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

export function SearchHighlights({ data }: { data: SearchResponse }) {
  const { topArtist: artist, upcomingEvent: event, featuring } = data;

  return (
    <>
      {artist && (
        <View style={styles.row}>
          <Action
            accessibilityLabel={artist.name}
            style={styles.artist}
            onPress={() => router.push({
              pathname: '/search/artist/[slug]',
              params: { slug: artist.slug },
            })}
          >
            <Image source={IMAGE_ASSETS[artist.imageKey]} style={styles.avatar} />
            <Description title={artist.name} subtitle={artist.subtitle} verified={artist.verified} />
          </Action>
          <FollowButton slug={artist.slug} following={artist.isFollowing} />
        </View>
      )}
      {event && (
        <View style={styles.row}>
          <View style={styles.date}>
            <Text style={styles.month}>{event.monthShort}</Text>
            <Text style={styles.day}>{event.dayOfMonth}</Text>
          </View>
          <Description title={event.title} subtitle={event.subtitle} />
          <SaveButton id={event.id} title={event.title} saved={event.isSaved} />
        </View>
      )}
      {featuring && <Featuring section={featuring} />}
    </>
  );
}

export function CatalogRow({ item }: { item: SearchResultItem }) {
  return (
    <View style={styles.row}>
      <Image source={IMAGE_ASSETS[item.imageKey]} style={styles.cover} />
      <Description title={item.title} subtitle={item.subtitle} />
      {item.hasOverflowMenu && (
        <View style={styles.menu}>
          <TrackMenu id={item.id} title={item.title} saved={item.isSaved} artistSlug={item.artistSlug} />
        </View>
      )}
      <SaveButton id={item.id} title={item.title} saved={item.isSaved} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 16, gap: 12,
  },
  artist: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24 },
  cover: { width: 48, height: 48, borderRadius: 3, borderCurve: 'continuous' },
  date: {
    minWidth: 48, minHeight: 48, backgroundColor: '#211E21', alignItems: 'center',
    justifyContent: 'center', borderRadius: 4, borderCurve: 'continuous',
  },
  month: { color: colors.textPrimary, fontSize: 10, fontWeight: '700' },
  day: { color: colors.textPrimary, fontSize: 18, fontWeight: '700' },
  description: { flex: 1, gap: 1 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  title: { color: colors.textPrimary, fontSize: 16, lineHeight: 21, flexShrink: 1 },
  subtitle: { color: colors.textSecondary, fontSize: 13, lineHeight: 18, letterSpacing: -0.25 },
  menu: { marginRight: 8 },
  section: { paddingVertical: 12, gap: 12 },
  heading: {
    color: colors.textPrimary, fontSize: 20, fontWeight: '700', lineHeight: 24,
    marginHorizontal: 16, letterSpacing: -0.5,
  },
  cards: { paddingHorizontal: 16, gap: 16 },
  artwork: { width: '100%', aspectRatio: 1 },
  caption: {
    marginTop: 8, color: colors.textPrimary, fontSize: 13, lineHeight: 18, fontWeight: '700', letterSpacing: -0.35,
  },
});
