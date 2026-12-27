import { StyleSheet, Text, View } from 'react-native';
import { SaveToggleButton } from '@/components/music/save-toggle-button';
import { colors, radius, spacing, typography } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

export interface EventRowProps {
  event: ArtistEventItem;
}

export function EventRow({ event }: EventRowProps) {
  return (
    <View style={styles.row}>
      <View
        accessible
        accessibilityLabel={`${event.title}, ${event.subtitle}, ${event.monthShort} ${event.dayOfMonth}`}
        style={styles.details}
      >
        <View style={styles.dateBadge}>
          <Text maxFontSizeMultiplier={1.3} style={styles.month}>
            {event.monthShort}
          </Text>
          <Text maxFontSizeMultiplier={1.3} style={styles.day}>
            {event.dayOfMonth}
          </Text>
        </View>

        <View style={styles.titles}>
          <Text numberOfLines={1} style={styles.title}>
            {event.title}
          </Text>
          <Text numberOfLines={1} style={styles.subtitle}>
            {event.subtitle}
          </Text>
        </View>
      </View>

      <SaveToggleButton
        itemId={event.id}
        itemTitle={`${event.title} at ${event.venue}`}
        isSaved={event.isSaved}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  details: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  dateBadge: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
  },
  month: {
    color: colors.textPrimary,
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '700',
  },
  day: {
    color: colors.textPrimary,
    fontSize: 17,
    lineHeight: 19,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  titles: {
    flex: 1,
  },
  title: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
