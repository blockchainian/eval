import { StyleSheet, Text, View } from 'react-native';
import { SaveToggleButton } from '@/components/music/save-toggle-button';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

export interface EventRowProps {
  event: ArtistEventItem;
  onToggleSaved: () => void;
}

/**
 * Event date badge, title and subtitle with a ⊕ save toggle.
 */
export function EventRow({ event, onToggleSaved }: EventRowProps) {
  return (
    <View style={styles.row} testID={`event-row-${event.id}`}>
      <View
        style={styles.dateBadge}
        accessible
        accessibilityLabel={`${event.monthShort} ${event.dayOfMonth}`}
      >
        <Text style={styles.month}>{event.monthShort}</Text>
        <Text style={styles.day}>{event.dayOfMonth}</Text>
      </View>
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {event.title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {event.subtitle}
        </Text>
      </View>
      <SaveToggleButton
        testID={`save-${event.id}`}
        itemTitle={`${event.title} ${event.monthShort} ${event.dayOfMonth}`}
        isSaved={event.isSaved}
        onPress={onToggleSaved}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: layout.screenPadding,
    paddingRight: spacing.xs,
    paddingVertical: spacing.sm,
  },
  dateBadge: {
    width: layout.rowArtworkSize,
    height: layout.rowArtworkSize,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  month: {
    ...typography.label,
    color: colors.textPrimary,
  },
  day: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
    lineHeight: 20,
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
    marginRight: -spacing.sm,
  },
  title: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
