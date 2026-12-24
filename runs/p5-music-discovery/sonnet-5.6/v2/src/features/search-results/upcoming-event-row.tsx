import { StyleSheet, Text, View } from 'react-native';
import { SaveButton } from '@/components/ui/save-button';
import { colors } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

interface UpcomingEventRowProps {
  event: ArtistEventItem;
  onToggleSave: () => void;
}

export function UpcomingEventRow({ event, onToggleSave }: UpcomingEventRowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.calendarTile}>
        <Text style={styles.month}>{event.monthShort}</Text>
        <Text style={styles.day}>{event.dayOfMonth}</Text>
      </View>

      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={2}>
          {event.title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {event.subtitle}
        </Text>
      </View>

      <SaveButton itemTitle={event.title} isSaved={event.isSaved} onPress={onToggleSave} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 16,
    paddingRight: 8,
  },
  calendarTile: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,
    borderCurve: 'continuous',
    backgroundColor: colors.headerSurface,
  },
  month: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '500',
  },
  day: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '500',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
  },
});
