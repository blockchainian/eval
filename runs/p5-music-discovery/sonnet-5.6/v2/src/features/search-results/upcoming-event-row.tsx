import { StyleSheet, Text, View } from 'react-native';
import { SaveButton } from '@/components/save-button';
import { colors, radius, spacing } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

export interface UpcomingEventRowProps {
  event: ArtistEventItem;
}

export function UpcomingEventRow({ event }: UpcomingEventRowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.dateTile}>
        <Text style={styles.month}>{event.monthShort}</Text>
        <Text style={styles.day}>{event.dayOfMonth}</Text>
      </View>
      <View style={styles.eventText}>
        <Text numberOfLines={1} style={styles.title}>
          {event.title}
        </Text>
        <Text numberOfLines={1} style={styles.subtitle}>
          {event.subtitle}
        </Text>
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
    gap: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: 3,
  },
  dateTile: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.searchHeader,
  },
  month: {
    color: colors.textPrimary,
    fontSize: 10,
    fontWeight: '700',
  },
  day: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  eventText: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
  },
});
