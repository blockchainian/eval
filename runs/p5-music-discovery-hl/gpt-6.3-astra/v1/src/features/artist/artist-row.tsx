import { Alert, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { SaveButton, TrackMenu } from '@/components/library-controls';
import { Action } from '@/components/ui/action';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { ArtistClip, ArtistEventItem, ArtistMerchItem, ArtistPopularTrack } from '@/types/music';

export type ArtistItem = ArtistPopularTrack | ArtistClip | ArtistEventItem | ArtistMerchItem;

interface ArtistRowProps {
  item: ArtistItem;
  active: boolean;
  onPlay: (id: string) => void;
}

export function ArtistRow({ item, active, onPlay }: ArtistRowProps) {
  if ('rank' in item) {
    return (
      <View style={styles.row}>
        <Action
          accessibilityLabel={item.title}
          accessibilityState={{ selected: active }}
          onPress={() => onPlay(item.id)}
          style={styles.track}>
          <Text style={styles.rank}>{item.rank}</Text>
          <Image source={IMAGE_ASSETS[item.imageKey]} style={styles.cover} />
          <View style={styles.details}>
            <Text style={[styles.title, active && styles.active]}>{item.title}</Text>
            <View style={styles.count}>
              {item.hasVideo && <SymbolView name="play.rectangle" size={13} tintColor={colors.textSecondary} />}
              <Text style={styles.subtitle}>{item.hasVideo && 'Video • '}{item.playCountDisplay}</Text>
            </View>
          </View>
        </Action>
        {item.isSaved && <SaveButton id={item.id} title={item.title} saved />}
        <TrackMenu id={item.id} title={item.title} saved={item.isSaved} />
      </View>
    );
  }

  if ('venue' in item) {
    return (
      <View style={styles.row}>
        <View style={styles.date}>
          <Text style={styles.subtitle}>{item.monthShort}</Text>
          <Text style={styles.title}>{item.dayOfMonth}</Text>
        </View>
        <View style={styles.details}>
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.subtitle}>{item.subtitle}</Text>
        </View>
        <SaveButton id={item.id} title={item.venue} saved={item.isSaved} />
      </View>
    );
  }

  const content = (
    <>
      <Image source={IMAGE_ASSETS[item.imageKey]} style={styles.cover} />
      <View style={styles.details}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.subtitle}>{'durationLabel' in item ? item.durationLabel : item.priceDisplay}</Text>
      </View>
    </>
  );

  if ('durationLabel' in item) {
    return (
      <Action style={styles.row} onPress={() => Alert.alert(item.title, item.durationLabel)}>
        {content}
      </Action>
    );
  }

  return <View style={styles.row}>{content}</View>;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 12,
  },
  track: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 12 },
  rank: { color: 'white', fontSize: 13, minWidth: 14, textAlign: 'center' },
  cover: { width: 48, height: 48, borderRadius: 4, borderCurve: 'continuous' },
  details: { flex: 1, gap: 4 },
  title: { color: 'white', fontSize: 16, lineHeight: 22 },
  active: { color: '#1ED860' },
  count: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  subtitle: { color: colors.textSecondary, fontSize: 13, lineHeight: 17, fontVariant: ['tabular-nums'] },
  date: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 48,
    minHeight: 48,
    borderRadius: 4,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
});
