import { StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '@/theme';

export interface EventDateBadgeProps {
  monthShort: string;
  dayOfMonth: string;
}

export function EventDateBadge({
  monthShort,
  dayOfMonth,
}: EventDateBadgeProps) {
  return (
    <View style={styles.badge} accessible={false}>
      <Text style={styles.monthText}>{monthShort}</Text>
      <Text style={styles.dayText}>{dayOfMonth}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.eventBadgeBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textPrimary,
    lineHeight: 13,
  },
  dayText: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
    lineHeight: 21,
  },
});
