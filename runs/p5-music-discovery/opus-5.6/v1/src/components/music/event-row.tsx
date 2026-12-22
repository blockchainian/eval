import { StyleSheet, Text, View } from 'react-native';
import { SaveButton } from '@/components/music/save-button';
import { colors, layout, spacing, typography } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

export interface EventRowProps {
  event: ArtistEventItem;
  onToggleSaved: () => void;
}

export function EventRow({ event, onToggleSaved }: EventRowProps) {
  return (
    <View style={styles.row}>
      <View
        accessible
        accessibilityLabel={`${event.monthShort} ${event.dayOfMonth}`}
        style={styles.calendarTile}
      >
        <Text maxFontSizeMultiplier={1.2} style={styles.month}>
          {event.monthShort}
        </Text>
        <Text maxFontSizeMultiplier={1.2} style={styles.day}>
          {event.dayOfMonth}
        </Text>
      </View>

      <View accessible style={styles.labels}>
        <Text numberOfLines={1} style={styles.title}>
          {event.title}
        </Text>
        <Text numberOfLines={2} style={styles.subtitle}>
          {event.subtitle}
        </Text>
      </View>

      <SaveButton
        itemTitle={event.subtitle}
        isSaved={event.isSaved}
        onToggleSaved={onToggleSaved}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: layout.screenGutter,
    paddingRight: spacing.sm,
    paddingVertical: spacing.sm,
  },
  calendarTile: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,
    borderCurve: 'continuous',
    backgroundColor: colors.surfaceElevated,
  },
  month: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '500',
  },
  day: {
    color: colors.textPrimary,
    fontSize: 20,
    lineHeight: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  labels: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...typography.body,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
