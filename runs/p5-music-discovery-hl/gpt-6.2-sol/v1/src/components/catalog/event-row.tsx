import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@/theme';
import type { ArtistEventItem } from '@/types/music';
import { CatalogActions } from './catalog-actions';

export function EventRow({ event }: { event: ArtistEventItem }) {
  return (
    <View style={styles.row}>
      <View style={styles.date}>
        <Text style={styles.month}>{event.monthShort}</Text>
        <Text style={styles.day}>{event.dayOfMonth}</Text>
      </View>
      <View style={styles.copy}>
        <Text style={styles.title}>{event.title}</Text>
        <Text style={styles.subtitle}>{event.subtitle}</Text>
      </View>
      <CatalogActions id={event.id} title={event.venue} isSaved={event.isSaved} showSave />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingVertical: 8 },
  date: {
    minWidth: 48, minHeight: 48, paddingHorizontal: 3, justifyContent: 'center',
    alignItems: 'center', backgroundColor: '#232023', borderRadius: 4, borderCurve: 'continuous',
  },
  month: { color: colors.textPrimary, fontSize: 10, fontWeight: '700' },
  day: { color: colors.textPrimary, fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  copy: { flex: 1, marginLeft: 12, gap: 3 },
  title: { color: colors.textPrimary, fontSize: 16 },
  subtitle: { color: colors.textSecondary, fontSize: 13 },
});
