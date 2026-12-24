import { StyleSheet, Text, View } from 'react-native';
import { SaveButton } from '@/components/ui/music-actions';
import { colors } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

interface EventRowProps {
  event: ArtistEventItem;
  onToggleSave: () => void;
  disabled?: boolean;
}

export function EventRow({ event, onToggleSave, disabled }: EventRowProps) {
  return (
    <View style={styles.row}>
      <View accessible accessibilityLabel={`${event.monthShort} ${event.dayOfMonth}`} style={styles.dateTile}>
        <Text style={styles.month}>{event.monthShort}</Text>
        <Text style={styles.day}>{event.dayOfMonth}</Text>
      </View>

      <View style={styles.eventDetails}>
        <Text style={styles.title} numberOfLines={1}>{event.title}</Text>
        <Text style={styles.subtitle} numberOfLines={1}>{event.subtitle}</Text>
      </View>

      <SaveButton title={event.venue} isSaved={event.isSaved} onPress={onToggleSave} disabled={disabled} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateTile: {
    minWidth: 48,
    minHeight: 48,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#211E21',
    borderRadius: 4,
    borderCurve: 'continuous',
  },
  month: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  day: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  eventDetails: {
    flex: 1,
    paddingLeft: 12,
    gap: 3,
    paddingVertical: 4,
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
