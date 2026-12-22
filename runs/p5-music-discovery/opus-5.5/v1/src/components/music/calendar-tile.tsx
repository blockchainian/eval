import { StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '@/theme';

export interface CalendarTileProps {
  monthShort: string;
  dayOfMonth: string;
}

/** 48x48 dark date tile showing the month over the day. */
export function CalendarTile({ monthShort, dayOfMonth }: CalendarTileProps) {
  return (
    <View style={styles.tile} accessible={false}>
      <Text style={styles.month} numberOfLines={1}>
        {monthShort}
      </Text>
      <Text style={styles.day} numberOfLines={1}>
        {dayOfMonth}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    backgroundColor: colors.headerElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  month: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
    textTransform: 'uppercase',
  },
  day: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
});
