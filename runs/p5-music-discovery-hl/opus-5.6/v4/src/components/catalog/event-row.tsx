import { StyleSheet, Text, View } from 'react-native';
import { SaveButton } from '@/components/catalog/save-button';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

export function EventRow({ event }: { event: ArtistEventItem }) {
  return (
    <View testID={`event-${event.id}`} style={styles.row}>
      <View style={styles.dateBadge}>
        <Text style={styles.month}>{event.monthShort}</Text>
        <Text style={styles.day}>{event.dayOfMonth}</Text>
      </View>

      <View style={styles.details}>
        <Text numberOfLines={1} style={styles.title}>
          {event.title}
        </Text>
        <Text numberOfLines={1} style={styles.subtitle}>
          {event.subtitle}
        </Text>
      </View>

      <SaveButton itemId={event.id} itemTitle={event.venue} isSaved={event.isSaved} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  dateBadge: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  month: {
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  day: {
    fontSize: 17,
    lineHeight: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  details: {
    flex: 1,
    gap: 1,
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
