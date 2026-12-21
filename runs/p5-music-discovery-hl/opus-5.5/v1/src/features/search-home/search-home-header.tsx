import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { IconButton } from '@/components/ui/icon-button';
import { colors, layout, radius, spacing, typography } from '@/theme';
import type { ViewerProfile } from '@/types/music';

export interface SearchHomeHeaderProps {
  viewer: ViewerProfile;
  searchPlaceholder: string;
  onPressSearch: () => void;
  onPressCamera: () => void;
}

/**
 * Viewer avatar, "Search" title, camera button and the tappable search field.
 */
export function SearchHomeHeader({
  viewer,
  searchPlaceholder,
  onPressSearch,
  onPressCamera,
}: SearchHomeHeaderProps) {
  return (
    <View>
      <View style={styles.titleRow}>
        <View
          style={[styles.avatar, { backgroundColor: viewer.avatarBgColor }]}
          accessible
          accessibilityLabel={viewer.displayName}
          accessibilityRole="image"
        >
          <Text style={styles.avatarInitial}>{viewer.initial}</Text>
        </View>
        <Text accessibilityRole="header" style={styles.title}>
          Search
        </Text>
        <IconButton
          testID="camera-button"
          symbol="camera"
          size={28}
          accessibilityLabel="Search with camera"
          onPress={onPressCamera}
          style={styles.camera}
        />
      </View>
      <HapticPressable
        testID="search-entry"
        accessibilityRole="search"
        accessibilityLabel={searchPlaceholder}
        accessibilityHint="Opens search"
        onPress={onPressSearch}
        pressedOpacity={0.85}
        style={styles.searchField}
      >
        <SymbolView name="magnifyingglass" size={22} tintColor={colors.searchFieldText} />
        <Text style={styles.placeholder} numberOfLines={1}>
          {searchPlaceholder}
        </Text>
      </HapticPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.sm + 2,
    paddingBottom: spacing.md + 2,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.textOnAccent,
  },
  title: {
    ...typography.screenTitle,
    fontSize: 23,
    color: colors.textPrimary,
    flex: 1,
  },
  camera: {
    marginRight: -spacing.xxs,
  },
  searchField: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.searchField,
    minHeight: layout.minTouchTarget,
  },
  placeholder: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.searchFieldText,
    flexShrink: 1,
  },
});
