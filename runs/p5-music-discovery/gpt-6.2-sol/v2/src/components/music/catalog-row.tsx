import type { ReactNode } from 'react';
import { ActionSheetIOS, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { ArtistEventItem, AssetKey } from '@/types/music';
import { IconButton, playbackGreen, selectWithHaptics } from './music-controls';

export function CatalogRow({ title, subtitle, artwork, actions, onPress, active, accessibilityLabel, verified, disabled }: {
  title: string;
  subtitle: ReactNode;
  artwork: ReactNode;
  actions?: ReactNode;
  onPress?: () => void;
  active?: boolean;
  accessibilityLabel?: string;
  verified?: boolean;
  disabled?: boolean;
}) {
  const summary = (
    <>
      {artwork}
      <View style={styles.copy}>
        <View style={styles.titleLine}>
          <Text numberOfLines={2} style={[styles.title, active && styles.active, verified && styles.verifiedTitle]}>{title}</Text>
          {verified && <SymbolView name="checkmark.seal.fill" tintColor={colors.verifiedBlue} size={15} />}
        </View>
        {typeof subtitle === 'string' ? (
          <Text numberOfLines={2} style={styles.subtitle}>{subtitle}</Text>
        ) : subtitle}
      </View>
    </>
  );

  return (
    <View style={styles.row}>
      {onPress ? (
        <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel}
          accessibilityState={{ selected: active, disabled }} disabled={disabled}
          onPress={() => selectWithHaptics(onPress)}
          style={({ pressed }) => [styles.summary, pressed && styles.pressed]}>
          {summary}
        </Pressable>
      ) : <View style={styles.summary}>{summary}</View>}
      {actions}
    </View>
  );
}

export function CatalogCover({ imageKey, circular }: { imageKey: AssetKey; circular?: boolean }) {
  return <Image source={IMAGE_ASSETS[imageKey]} style={[styles.cover, circular && styles.circular]} />;
}

export function SaveButton({ title, saved, disabled, onPress }: {
  title: string;
  saved: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return <IconButton icon={saved ? 'checkmark.circle.fill' : 'plus.circle'}
    label={saved ? 'Remove ' + title + ' from Library' : 'Save ' + title + ' to Library'}
    selected={saved} disabled={disabled} tint={saved ? playbackGreen : colors.textSecondary}
    onPress={onPress} size={25} />;
}

export function EventRow({ event, disabled, onSave }: {
  event: ArtistEventItem;
  disabled: boolean;
  onSave: () => void;
}) {
  return <CatalogRow title={event.title} subtitle={event.subtitle} artwork={
    <View style={styles.calendar} accessible accessibilityLabel={event.monthShort + ' ' + event.dayOfMonth}>
      <Text style={styles.subtitle}>{event.monthShort}</Text>
      <Text style={styles.day}>{event.dayOfMonth}</Text>
    </View>
  } actions={<SaveButton title={event.title} saved={event.isSaved} disabled={disabled} onPress={onSave} />} />;
}

export function showLibraryMenu(saved: boolean, onSave: () => void, onGoToArtist?: () => void) {
  const options = ['Cancel', saved ? 'Remove from Library' : 'Save to Library'];
  if (onGoToArtist) {
    options.push('Go to Artist');
  }

  ActionSheetIOS.showActionSheetWithOptions({ options, cancelButtonIndex: 0, userInterfaceStyle: 'dark' }, (index) => {
    if (index === 1) {
      onSave();
    }
    if (index === 2) {
      onGoToArtist?.();
    }
  });
}

const styles = StyleSheet.create({
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center' },
  summary: { flex: 1, minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  copy: { flex: 1, gap: 3 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  title: { color: colors.textPrimary, fontSize: 16, flexShrink: 1 },
  verifiedTitle: { fontWeight: '700' },
  active: { color: playbackGreen },
  subtitle: { color: colors.textSecondary, fontSize: 13 },
  cover: { width: 48, height: 48, borderRadius: 4, borderCurve: 'continuous' },
  circular: { borderRadius: 24 },
  calendar: {
    width: 48, minHeight: 48, borderRadius: 4, borderCurve: 'continuous',
    backgroundColor: '#211E21', alignItems: 'center', justifyContent: 'center',
  },
  day: { color: colors.textPrimary, fontSize: 19, fontWeight: '700' },
  pressed: { opacity: 0.65 },
});
