import { StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '@/theme';

export interface CalendarDateTileProps {
  monthShort: string;
  dayOfMonth: string;
}

export function CalendarDateTile({
  monthShort,
  dayOfMonth,
}: CalendarDateTileProps) {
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
    backgroundColor: colors.searchHeaderBackground,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  month: {
    fontSize: 11,
    lineHeight: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    textTransform: 'uppercase',
  },
  day: {
    fontSize: 18,
    lineHeight: 22,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
});
