import { StyleSheet, Text, View } from 'react-native';
import { SaveButton } from '@/components/catalog/save-button';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

export interface EventRowProps {
  event: ArtistEventItem;
}

export function EventRow({ event }: EventRowProps) {
  return (
    <View style={styles.row}>
      <View
        accessible
        accessibilityLabel={`${event.title}, ${event.subtitle}, ${event.monthShort} ${event.dayOfMonth}`}
        style={styles.details}
      >
        <View style={styles.dateBadge}>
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

      <SaveButton
        itemId={event.id}
        itemTitle={`${event.title}, ${event.venue}`}
        isSaved={event.isSaved}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: 3,
    paddingVertical: spacing.sm,
  },
  details: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  dateBadge: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  month: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  day: {
    fontSize: 16,
    lineHeight: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    color: colors.textPrimary,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.body,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
