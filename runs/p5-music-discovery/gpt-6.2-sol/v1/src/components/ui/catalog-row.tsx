import { ActionSheetIOS, StyleSheet, Text, View, type TextStyle } from 'react-native';
import type { ReactNode } from 'react';
import { Icon, IconButton, Tap } from '@/components/ui/music-ui';
import type { ArtistEventItem } from '@/types/music';
import { colors } from '@/theme';

export function openMenu(options: { label: string; onPress: () => void }[]) {
  ActionSheetIOS.showActionSheetWithOptions(
    { options: [...options.map(({ label }) => label), 'Cancel'], cancelButtonIndex: options.length, userInterfaceStyle: 'dark' },
    (index) => options[index]?.onPress(),
  );
}

export function SaveButton({ title, saved, disabled, onPress }: {
  title: string;
  saved: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <IconButton label={saved ? `Remove ${title} from Library` : `Save ${title} to Library`}
      name={saved ? 'checkmark.circle.fill' : 'plus.circle'}
      color={saved ? colors.accent : colors.textSecondary} onPress={onPress} selected={saved} disabled={disabled} />
  );
}

export function FollowButton({ following, onPress, disabled }: { following: boolean; onPress: () => void; disabled?: boolean }) {
  return (
    <Tap haptic onPress={onPress} disabled={disabled} accessibilityState={{ selected: following, disabled }} style={styles.followTarget}>
      <View style={styles.follow}>
        <Text style={styles.followText}>{following ? 'Following' : 'Follow'}</Text>
      </View>
    </Tap>
  );
}

export function CatalogRow({ title, subtitle, leading, actions, onPress, active, verified, video, numeric, disabled }: {
  title: string;
  subtitle: string;
  leading: ReactNode;
  actions?: ReactNode;
  onPress?: () => void;
  active?: boolean;
  verified?: boolean;
  video?: boolean;
  numeric?: boolean;
  disabled?: boolean;
}) {
  const body = (
    <>
      {leading}
      <View style={styles.details}>
        <View style={styles.titleLine}>
          <Text numberOfLines={2} style={[styles.title, verified && styles.bold, active && styles.active]}>{title}</Text>
          {verified && <Icon name="checkmark.seal.fill" color={colors.verifiedBlue} size={16} />}
        </View>
        <View style={styles.subtitleLine}>
          {video && <Icon name="video" size={13} color={colors.textSecondary} />}
          <Text numberOfLines={2} style={[styles.subtitle, numeric && styles.numeric]}>{video ? 'Video • ' : ''}{subtitle}</Text>
        </View>
      </View>
    </>
  );

  return (
    <View style={styles.row}>
      {onPress ? (
        <Tap haptic onPress={onPress} disabled={disabled} accessibilityLabel={[title, verified && 'Verified', video && 'Video', subtitle].filter(Boolean).join(', ')}
          accessibilityState={{ selected: active, disabled }} style={styles.body}>{body}</Tap>
      ) : <View style={styles.body}>{body}</View>}
      {actions}
    </View>
  );
}

export function EventRow({ event, disabled, onSave }: { event: ArtistEventItem; disabled?: boolean; onSave: () => void }) {
  const calendar = (
    <View accessible accessibilityLabel={`${event.monthShort} ${event.dayOfMonth}`} style={styles.calendar}>
      <Text style={styles.month}>{event.monthShort}</Text>
      <Text style={styles.day}>{event.dayOfMonth}</Text>
    </View>
  );
  return <CatalogRow title={event.title} subtitle={event.subtitle} leading={calendar}
    actions={<SaveButton title={`${event.title} event`} saved={event.isSaved} onPress={onSave} disabled={disabled} />} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingHorizontal: 16 },
  body: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, minHeight: 64 },
  details: { flex: 1, gap: 3 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  subtitleLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  title: { color: '#FFF', fontSize: 16, flexShrink: 1 },
  bold: { fontWeight: '700' },
  subtitle: { color: colors.textSecondary, fontSize: 13, flexShrink: 1 },
  numeric: { fontVariant: ['tabular-nums'] } satisfies TextStyle,
  active: { color: colors.accent },
  followTarget: { minHeight: 44, justifyContent: 'center', marginLeft: 4 },
  follow: { minWidth: 73, minHeight: 34, borderRadius: 18, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.textSecondary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  followText: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  calendar: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: '#211E21', borderRadius: 4, borderCurve: 'continuous' },
  month: { color: colors.textSecondary, fontSize: 11, textTransform: 'uppercase' },
  day: { color: '#FFF', fontWeight: '700', fontSize: 19 },
});
