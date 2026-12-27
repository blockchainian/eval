import { StyleSheet, Text, View } from 'react-native';
import { SaveItemButton } from '@/components/music/save-item-button';
import { colors, spacing, typography } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

export function ArtistEventRow({ event }: { event: ArtistEventItem }) {
  return (
    <View style={styles.row}>
      <View
        accessible
        accessibilityLabel={`${event.title}, ${event.monthShort} ${event.dayOfMonth}, ${event.subtitle}`}
        style={styles.details}
      >
        <View style={styles.dateTile}>
          <Text style={styles.month}>{event.monthShort}</Text>
          <Text style={styles.day}>{event.dayOfMonth}</Text>
        </View>

        <View style={styles.text}>
          <Text numberOfLines={1} style={styles.title}>
            {event.title}
          </Text>
          <Text numberOfLines={1} style={styles.subtitle}>
            {event.subtitle}
          </Text>
        </View>
      </View>

      <SaveItemButton
        itemId={event.id}
        itemTitle={`${event.title} at ${event.venue}`}
        isSaved={event.isSaved}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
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
  dateTile: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 3,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  month: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  day: {
    fontSize: 16,
    lineHeight: 18,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
