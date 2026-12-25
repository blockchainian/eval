import { StyleSheet, Text, View } from 'react-native';
import { CalendarDateTile } from '@/components/ui/calendar-date-tile';
import { SaveToggleButton } from '@/components/ui/save-toggle-button';
import { colors, spacing, typography } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

export interface UpcomingEventRowProps {
  event: ArtistEventItem;
  onToggleSave: (itemId: string) => void;
  isSavePending?: boolean;
}

export function UpcomingEventRow({
  event,
  onToggleSave,
  isSavePending = false,
}: UpcomingEventRowProps) {
  return (
    <View style={styles.container}>
      <CalendarDateTile
        monthShort={event.monthShort}
        dayOfMonth={event.dayOfMonth}
      />

      <View style={styles.metaColumn}>
        <Text style={styles.title} numberOfLines={1}>
          {event.title}
        </Text>

        <Text style={styles.subtitle} numberOfLines={1}>
          {event.subtitle}
        </Text>
      </View>

      <SaveToggleButton
        testID={`save-button-${event.id}`}
        isSaved={event.isSaved}
        itemTitle={event.title}
        disabled={isSavePending}
        onPress={() => onToggleSave(event.id)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  metaColumn: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.rowTitle,
    fontSize: 15,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
