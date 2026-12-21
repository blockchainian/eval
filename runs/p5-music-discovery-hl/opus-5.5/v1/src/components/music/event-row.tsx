import { StyleSheet, Text, View } from 'react-native';
import { SaveButton } from '@/components/ui/save-button';
import { colors, radius, sizes, spacing, typography } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

export interface EventRowProps {
  event: ArtistEventItem;
  onToggleSave: () => void;
}

export function EventRow({ event, onToggleSave }: EventRowProps) {
  return (
    <View style={styles.row}>
      <View
        style={styles.date}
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
        <Text
          style={styles.subtitle}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.9}
        >
          {event.subtitle}
        </Text>
      </View>
      <SaveButton
        testID={`save-${event.id}`}
        title={`${event.title}, ${event.venue}`}
        isSaved={event.isSaved}
        onPress={onToggleSave}
        style={styles.trailing}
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
  date: {
    width: sizes.artwork,
    height: sizes.artwork,
    borderRadius: radius.xs,
    borderCurve: 'continuous',
    backgroundColor: colors.dateSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  month: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  day: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  text: {
    flex: 1,
    gap: spacing.xxs,
  },
  title: {
    ...typography.rowTitle,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.bodyRegular,
    color: colors.textSecondary,
  },
  trailing: {
    marginRight: -spacing.md,
  },
});
