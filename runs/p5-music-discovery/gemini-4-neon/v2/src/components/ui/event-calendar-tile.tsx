import { StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '@/theme';

export interface EventCalendarTileProps {
  monthShort: string;
  dayOfMonth: string;
}

export function EventCalendarTile({
  monthShort,
  dayOfMonth,
}: EventCalendarTileProps) {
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
    backgroundColor: colors.calendarTile,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  month: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
    lineHeight: 13,
  },
  day: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    lineHeight: 21,
    fontVariant: ['tabular-nums'],
  },
});
