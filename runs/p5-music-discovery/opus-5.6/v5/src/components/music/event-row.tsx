import { StyleSheet, Text, View } from 'react-native';
import { MediaRow } from '@/components/music/media-row';
import { SavedItemButton } from '@/components/music/saved-item-button';
import { colors, layout, radius, typography } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

export interface EventRowProps {
  event: ArtistEventItem;
}

export function EventRow({ event }: EventRowProps) {
  return (
    <MediaRow
      leading={
        <View style={styles.dateBadge}>
          <Text maxFontSizeMultiplier={1.3} style={styles.month}>
            {event.monthShort}
          </Text>
          <Text maxFontSizeMultiplier={1.3} style={styles.day}>
            {event.dayOfMonth}
          </Text>
        </View>
      }
      title={event.title}
      subtitle={event.subtitle}
      trailing={
        <SavedItemButton
          itemId={event.id}
          itemTitle={`${event.title}, ${event.venue}`}
          isSaved={event.isSaved}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  dateBadge: {
    width: layout.rowArtworkSize,
    height: layout.rowArtworkSize,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    backgroundColor: colors.headerSurface,
  },
  month: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  day: {
    ...typography.tileTitle,
    fontSize: 18,
    lineHeight: 20,
    color: colors.textPrimary,
  },
});
