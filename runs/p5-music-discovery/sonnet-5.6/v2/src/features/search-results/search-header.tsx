import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { PillButton } from '@/components/ui/pill-button';
import { colors } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

interface SearchHeaderProps {
  query: string;
  placeholder: string | undefined;
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onChangeQuery: (query: string) => void;
  onChangeFilter: (filter: SearchFilterKey) => void;
  onCancel: () => void;
}

export function SearchHeader({
  query,
  placeholder,
  filters,
  activeFilter,
  onChangeQuery,
  onChangeFilter,
  onCancel,
}: SearchHeaderProps) {
  const insets = useSafeAreaInsets();
  const searchInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  // Focus only an empty search, so a prefilled deep link is not hidden by the keyboard.
  const [shouldAutoFocus] = useState(query === '');

  function clearQuery() {
    onChangeQuery('');
    searchInputRef.current?.focus();
  }

  return (
    <View style={[styles.header, { paddingTop: insets.top + 2 }]}>
      {/* Search field and cancel */}
      <View style={styles.inputRow}>
        <View style={styles.searchField}>
          <SymbolView name="magnifyingglass" tintColor={colors.textPrimary} size={16} />
          <TextInput
            ref={searchInputRef}
            accessibilityLabel="Search query"
            autoCorrect={false}
            autoFocus={shouldAutoFocus}
            hitSlop={{ top: 6, bottom: 6 }}
            keyboardAppearance="dark"
            onChangeText={onChangeQuery}
            placeholder={placeholder}
            placeholderTextColor={colors.textSecondary}
            returnKeyType="search"
            selectionColor={colors.accent}
            style={styles.input}
            value={query}
          />
          {query !== '' ? (
            <HapticPressable
              accessibilityLabel="Clear search"
              hitSlop={8}
              onPress={clearQuery}
              style={styles.clearButton}
            >
              <SymbolView name="xmark" tintColor={colors.textPrimary} size={14} />
            </HapticPressable>
          ) : null}
        </View>

        <HapticPressable accessibilityLabel="Cancel" onPress={onCancel} style={styles.cancelButton}>
          <Text style={styles.cancelLabel}>Cancel</Text>
        </HapticPressable>
      </View>

      {/* Filter chips */}
      <ScrollView
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        {filters.map((filter) => (
          <PillButton
            key={filter.key}
            label={filter.label}
            selected={filter.key === activeFilter}
            onPress={() => {
              onChangeFilter(filter.key === activeFilter ? 'all' : filter.key);
            }}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.headerSurface,
    paddingBottom: 4,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 16,
    paddingRight: 8,
  },
  searchField: {
    flex: 1,
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderCurve: 'continuous',
    backgroundColor: colors.searchField,
  },
  input: {
    flex: 1,
    paddingVertical: 6,
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '500',
  },
  clearButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    minWidth: 56,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelLabel: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '500',
  },
  chips: {
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
});
