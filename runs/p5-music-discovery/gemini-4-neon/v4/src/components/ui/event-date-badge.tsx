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
    <View style={styles.container} accessible={false}>
      <Text style={styles.month}>{monthShort}</Text>
      <Text style={styles.day}>{dayOfMonth}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.eventTileBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  month: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 13,
  },
  day: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 21,
    fontVariant: ['tabular-nums'],
  },
});
