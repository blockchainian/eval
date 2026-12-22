import { StyleSheet, Text, View } from 'react-native';
import { IconButton } from '@/components/ui/controls';
import { colors } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

export function SaveButton({ title, saved, onPress }: { title: string; saved: boolean; onPress: () => void }) {
  return (
    <IconButton
      label={saved ? `Remove ${title} from Library` : `Save ${title} to Library`}
      name={saved ? 'checkmark.circle.fill' : 'plus.circle'}
      color={saved ? '#1ED860' : colors.textSecondary}
      size={21}
      selected={saved}
      onPress={onPress}
    />
  );
}

export function EventRow({ event, onSave }: { event: ArtistEventItem; onSave: () => void }) {
  return (
    <View style={rowStyles.row}>
      <View accessible accessibilityLabel={`${event.monthShort} ${event.dayOfMonth}`} style={styles.date}>
        <Text style={styles.month}>{event.monthShort}</Text>
        <Text style={styles.day}>{event.dayOfMonth}</Text>
      </View>
      <View style={rowStyles.copy}>
        <Text style={rowStyles.title}>{event.title}</Text>
        <Text style={rowStyles.subtitle}>{event.subtitle}</Text>
      </View>
      <SaveButton title={event.venue} saved={event.isSaved} onPress={onSave} />
    </View>
  );
}

export const rowStyles = StyleSheet.create({
  row: { minHeight: 64, paddingVertical: 8, paddingLeft: 16, paddingRight: 3, flexDirection: 'row', alignItems: 'center' },
  artwork: { width: 48, height: 48 },
  copy: { flex: 1, marginLeft: 12, gap: 3 },
  title: { color: colors.textPrimary, fontSize: 16 },
  subtitle: { color: colors.textSecondary, fontSize: 13, fontVariant: ['tabular-nums'] },
});

const styles = StyleSheet.create({
  date: { width: 48, minHeight: 48, borderRadius: 4, borderCurve: 'continuous', backgroundColor: '#222023', justifyContent: 'center', alignItems: 'center' },
  month: { color: colors.textPrimary, fontSize: 10, fontWeight: '700' },
  day: { color: colors.textPrimary, fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
