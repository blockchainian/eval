import { StyleSheet, Text, View } from 'react-native';
import { SaveButton } from '@/components/ui/save-button';
import { colors } from '@/theme';
import type { ArtistProfileResponse } from '@/types/music';

interface ArtistEventRowProps {
  event: ArtistProfileResponse['events'][number];
  onToggleSave: () => void;
}

export function ArtistEventRow({ event, onToggleSave }: ArtistEventRowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.calendarTile}>
        <Text style={styles.month}>{event.monthShort}</Text>
        <Text style={styles.day}>{event.dayOfMonth}</Text>
      </View>

      <View style={styles.details}>
        <Text style={styles.title}>{event.title}</Text>
        <Text style={styles.subtitle}>{event.subtitle}</Text>
      </View>

      <SaveButton
        itemTitle={`${event.title} on ${event.monthShort} ${event.dayOfMonth}`}
        isSaved={event.isSaved}
        onPress={onToggleSave}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    paddingVertical: 8,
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
  },
  day: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  details: {
    flex: 1,
    gap: 3,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '500',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
  },
});
