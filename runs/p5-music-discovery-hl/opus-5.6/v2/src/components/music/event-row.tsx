import { StyleSheet, Text, View } from 'react-native';
import { MediaRow } from '@/components/music/media-row';
import { SaveItemButton } from '@/components/music/save-item-button';
import { colors, layout, radius } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

interface EventRowProps {
  event: ArtistEventItem;
}

export function EventRow({ event }: EventRowProps) {
  const dateBadge = (
    <View accessible style={styles.dateBadge}>
      <Text style={styles.month}>{event.monthShort}</Text>
      <Text style={styles.day}>{event.dayOfMonth}</Text>
    </View>
  );

  return (
    <View style={styles.row}>
      <MediaRow artwork={dateBadge} title={event.title} subtitle={event.subtitle}>
        <SaveItemButton itemId={event.id} itemTitle={event.subtitle} isSaved={event.isSaved} />
      </MediaRow>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingLeft: layout.screenPadding,
    paddingRight: 3,
  },
  dateBadge: {
    minWidth: layout.mediaSize,
    minHeight: layout.mediaSize,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  month: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  day: {
    fontSize: 17,
    lineHeight: 19,
    fontWeight: '800',
    color: colors.textPrimary,
  },
});
