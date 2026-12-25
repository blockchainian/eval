import { useRef, type ComponentRef } from 'react';
import { selectionAsync } from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

interface SearchHeaderProps {
  query: string;
  placeholder: string | undefined;
  autoFocus: boolean;
  activeFilter: SearchFilterKey;
  filters: SearchFilterOption[];
  onQueryChange: (query: string) => void;
  onFilterChange: (filter: SearchFilterKey) => void;
  onCancel: () => void;
}

export function SearchHeader({
  query,
  placeholder,
  autoFocus,
  activeFilter,
  filters,
  onQueryChange,
  onFilterChange,
  onCancel,
}: SearchHeaderProps) {
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.panel}>
      <View style={styles.inputRow}>
        <View style={styles.field}>
          <View pointerEvents="none" style={styles.fieldBackground} />
          <SymbolView
            accessible={false}
            name="magnifyingglass"
            size={16}
            tintColor={colors.textPrimary}
            weight="semibold"
          />
          <TextInput
            ref={inputRef}
            accessibilityLabel="Search query"
            testID="search-query"
            autoFocus={autoFocus}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardAppearance="dark"
            returnKeyType="search"
            placeholder={placeholder}
            placeholderTextColor={colors.textSecondary}
            value={query}
            onChangeText={onQueryChange}
            style={styles.input}
          />
          {query.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              style={({ pressed }) => [styles.clear, pressed && styles.pressed]}
              onPress={() => {
                onQueryChange('');
                inputRef.current?.focus();
              }}
            >
              <SymbolView accessible={false} name="xmark" size={14} tintColor={colors.textPrimary} weight="semibold" />
            </Pressable>
          )}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel"
          style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
          onPress={onCancel}
        >
          <Text style={styles.cancelLabel}>Cancel</Text>
        </Pressable>
      </View>

      <ScrollView
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
        accessibilityLabel="Search filters"
      >
        {filters.map(({ key, label }) => {
          const selected = key === activeFilter;

          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              style={({ pressed }) => [styles.filterButton, pressed && styles.pressed]}
              onPress={() => {
                void selectionAsync().catch(() => {});
                onFilterChange(selected ? 'all' : key);
              }}
            >
              <View style={[styles.filterPill, selected && styles.selectedPill]}>
                <Text style={[styles.filterLabel, selected && styles.selectedLabel]}>{label}</Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: '#211E21',
    paddingTop: 1,
    paddingBottom: 4,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 12,
  },
  field: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 9,
    gap: 8,
  },
  fieldBackground: {
    position: 'absolute',
    top: 6,
    right: 0,
    bottom: 6,
    left: 0,
    backgroundColor: '#373438',
    borderRadius: 8,
    borderCurve: 'continuous',
  },
  input: {
    flex: 1,
    minHeight: 44,
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    paddingVertical: 8,
    paddingRight: 4,
  },
  clear: {
    width: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancel: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
  },
  cancelLabel: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  filters: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterButton: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
  },
  filterPill: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: 13,
    paddingVertical: 4,
    backgroundColor: '#403E41',
    borderRadius: 16,
    borderCurve: 'continuous',
  },
  selectedPill: {
    backgroundColor: colors.textPrimary,
  },
  filterLabel: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  selectedLabel: {
    color: colors.background,
  },
  pressed: {
    opacity: 0.72,
  },
});
