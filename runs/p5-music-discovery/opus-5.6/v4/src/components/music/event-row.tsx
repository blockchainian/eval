import { StyleSheet, Text, View } from 'react-native';
import { SaveButton } from '@/components/music/save-button';
import { colors, spacing, typography } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

export interface EventRowProps {
  event: ArtistEventItem;
  onToggleSave: () => void;
}

export function EventRow({ event, onToggleSave }: EventRowProps) {
  return (
    <View testID={`event-row-${event.id}`} style={styles.row}>
      <View style={styles.calendarTile}>
        <Text maxFontSizeMultiplier={1.3} style={styles.month}>
          {event.monthShort}
        </Text>
        <Text maxFontSizeMultiplier={1.3} style={styles.day}>
          {event.dayOfMonth}
        </Text>
      </View>

      <View style={styles.details}>
        <Text numberOfLines={1} style={styles.title}>
          {event.title}
        </Text>
        <Text numberOfLines={1} style={styles.subtitle}>
          {event.subtitle}
        </Text>
      </View>

      <SaveButton
        testID={`save-${event.id}`}
        title={`${event.title}, ${event.venue}`}
        isSaved={event.isSaved}
        onToggleSave={onToggleSave}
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
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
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
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 21,
    color: colors.textPrimary,
  },
  details: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    fontWeight: '400',
    color: colors.textSecondary,
  },
});
