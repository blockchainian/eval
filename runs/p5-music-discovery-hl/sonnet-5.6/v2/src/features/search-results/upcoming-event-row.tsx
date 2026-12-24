import { StyleSheet, Text, View } from 'react-native';
import { SaveButton } from '@/components/ui/save-button';
import { SearchResultRow } from '@/features/search-results/search-result-row';
import { colors, spacing } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

export function UpcomingEventRow({ event }: { event: ArtistEventItem }) {
  return (
    <View style={styles.container}>
      <SearchResultRow
        artwork={
          <View style={styles.dateBlock}>
            <Text style={styles.month}>{event.monthShort}</Text>
            <Text style={styles.day}>{event.dayOfMonth}</Text>
          </View>
        }
        title={event.title}
        subtitle={event.subtitle}
      >
        <SaveButton itemId={event.id} itemTitle={event.title} isSaved={event.isSaved} />
      </SearchResultRow>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingLeft: spacing.lg,
    paddingRight: 3,
  },
  dateBlock: {
    width: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,
    borderCurve: 'continuous',
    backgroundColor: colors.searchHeader,
  },
  month: {
    color: colors.textPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
  day: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
});
