import { StyleSheet, Text, View } from 'react-native';
import { SaveItemButton } from '@/components/catalog/save-item-button';
import { colors, spacing, typography } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

export interface EventRowProps {
  event: ArtistEventItem;
}

export function EventRow({ event }: EventRowProps) {
  return (
    <View style={styles.row}>
      <View
        accessible
        accessibilityLabel={`${event.monthShort} ${event.dayOfMonth}, ${event.title}, ${event.subtitle}`}
        style={styles.details}
      >
        <View style={styles.calendarTile}>
          <Text maxFontSizeMultiplier={1.3} style={styles.month}>
            {event.monthShort}
          </Text>
          <Text maxFontSizeMultiplier={1.3} style={styles.day}>
            {event.dayOfMonth}
          </Text>
        </View>

        <View style={styles.titles}>
          <Text numberOfLines={1} style={styles.title}>
            {event.title}
          </Text>
          <Text numberOfLines={2} style={styles.subtitle}>
            {event.subtitle}
          </Text>
        </View>
      </View>

      <SaveItemButton
        itemId={event.id}
        itemLabel={`${event.title} on ${event.monthShort} ${event.dayOfMonth}`}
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
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  details: {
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
    backgroundColor: colors.calendarTile,
  },
  month: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  day: {
    fontSize: 19,
    lineHeight: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    color: colors.textPrimary,
  },
  titles: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
