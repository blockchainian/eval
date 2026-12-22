import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from '@/components/ui/icon-button';
import { PillButton } from '@/components/ui/pill-button';
import { getHitSlop } from '@/lib/hit-slop';
import { colors, radius, spacing } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

export interface SearchHeaderProps {
  query: string;
  placeholder: string;
  autoFocus: boolean;
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onChangeQuery: (query: string) => void;
  onSelectFilter: (filter: SearchFilterOption['key']) => void;
  onCancel: () => void;
}

/** Elevated sticky panel with the live search field and filter chips. */
export function SearchHeader({
  query,
  placeholder,
  autoFocus,
  filters,
  activeFilter,
  onChangeQuery,
  onSelectFilter,
  onCancel,
}: SearchHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.panel, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.inputRow}>
        <View style={styles.field}>
          <TextInput
            value={query}
            onChangeText={onChangeQuery}
            autoFocus={autoFocus}
            placeholder={placeholder}
            placeholderTextColor={colors.textSecondary}
            selectionColor={colors.accent}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="never"
            accessibilityLabel="Search query"
            style={styles.input}
          />
          {query.length > 0 ? (
            <IconButton
              symbol="xmark"
              size={16}
              accessibilityLabel="Clear search"
              onPress={() => onChangeQuery('')}
            />
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel"
          hitSlop={getHitSlop(56, 32)}
          onPress={onCancel}
          style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
        >
          <Text style={styles.cancelLabel}>Cancel</Text>
        </Pressable>
      </View>
      {filters.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.chips}
        >
          {filters.map((filter) => (
            <PillButton
              key={filter.key}
              label={filter.label}
              selected={activeFilter === filter.key}
              onPress={() => onSelectFilter(filter.key)}
            />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: colors.headerElevated,
    paddingBottom: spacing.md,
    gap: spacing.md,
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    zIndex: 1,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  field: {
    flex: 1,
    minHeight: 32,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.searchField,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    paddingVertical: 6,
    fontSize: 15,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  cancel: {
    justifyContent: 'center',
    minHeight: 32,
  },
  pressed: {
    opacity: 0.6,
  },
  cancelLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  chips: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
});
