import { StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '@/theme';

interface EventCalendarBadgeProps {
  monthShort: string;
  dayOfMonth: string;
}

export function EventCalendarBadge({
  monthShort,
  dayOfMonth,
}: EventCalendarBadgeProps) {
  return (
    <View style={styles.badge} accessible={false}>
      <Text style={styles.month}>{monthShort}</Text>
      <Text style={styles.day}>{dayOfMonth}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.calendarBadge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  month: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textPrimary,
    lineHeight: 14,
  },
  day: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    lineHeight: 21,
    fontVariant: ['tabular-nums'],
  },
});
