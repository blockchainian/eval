import { StyleSheet, Text, View } from 'react-native';
import { LibrarySaveButton } from '@/components/music/library-save-button';
import { colors, spacing } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

interface EventRowProps {
  event: ArtistEventItem;
}

export function EventRow({ event }: EventRowProps) {
  return (
    <View style={styles.row}>
      <View
        accessible
        accessibilityLabel={`${event.title}, ${event.monthShort} ${event.dayOfMonth}, ${event.subtitle}`}
        style={styles.eventSummary}
      >
        <View style={styles.calendarTile}>
          <Text maxFontSizeMultiplier={1.3} style={styles.month}>
            {event.monthShort}
          </Text>
          <Text maxFontSizeMultiplier={1.3} style={styles.day}>
            {event.dayOfMonth}
          </Text>
        </View>

        <View style={styles.eventText}>
          <Text numberOfLines={1} style={styles.title}>
            {event.title}
          </Text>
          <Text numberOfLines={1} style={styles.subtitle}>
            {event.subtitle}
          </Text>
        </View>
      </View>

      <LibrarySaveButton
        itemId={event.id}
        itemName={`${event.title} at ${event.venue}`}
        isSaved={event.isSaved}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: 6,
  },
  eventSummary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  calendarTile: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,
    borderCurve: 'continuous',
    backgroundColor: colors.resultsHeader,
  },
  month: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '500',
  },
  day: {
    color: colors.textPrimary,
    fontSize: 19,
    fontWeight: '800',
    lineHeight: 22,
  },
  eventText: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
  },
});
