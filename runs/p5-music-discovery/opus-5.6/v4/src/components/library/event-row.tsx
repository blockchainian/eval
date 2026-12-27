import { StyleSheet, Text, View } from 'react-native';
import { SaveButton } from '@/components/library/save-button';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

export interface EventRowProps {
  event: ArtistEventItem;
}

export function EventRow({ event }: EventRowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.dateTile}>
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

      <SaveButton item={event} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  dateTile: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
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
  details: {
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
