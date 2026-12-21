import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { IconButton } from '@/components/ui/icon-button';
import { PillButton } from '@/components/ui/pill-button';
import { Tappable } from '@/components/ui/tappable';
import { colors, radius, spacing } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

export interface SearchFieldHeaderProps {
  query: string;
  placeholder: string;
  autoFocus: boolean;
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onChangeQuery: (text: string) => void;
  onCancel: () => void;
  onSelectFilter: (filter: SearchFilterKey) => void;
}

export function SearchFieldHeader({
  query,
  placeholder,
  autoFocus,
  filters,
  activeFilter,
  onChangeQuery,
  onCancel,
  onSelectFilter,
}: SearchFieldHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.inputRow}>
        <View style={styles.field}>
          <TextInput
            testID="search-input"
            value={query}
            onChangeText={onChangeQuery}
            placeholder={placeholder}
            placeholderTextColor={colors.textSecondary}
            autoFocus={autoFocus}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            clearButtonMode="never"
            selectionColor={colors.accent}
            keyboardAppearance="dark"
            accessibilityLabel="Search query"
            style={styles.input}
          />
          {query.length > 0 ? (
            <IconButton
              testID="search-clear"
              symbol="xmark"
              size={18}
              weight="light"
              color={colors.textSecondary}
              accessibilityLabel="Clear search"
              onPress={() => onChangeQuery('')}
              style={styles.clear}
            />
          ) : null}
        </View>
        <Tappable
          testID="search-cancel"
          accessibilityRole="button"
          hitSlop={{ top: 12, bottom: 12, left: 4, right: 8 }}
          onPress={onCancel}
          style={styles.cancel}
        >
          <Text style={styles.cancelLabel}>Cancel</Text>
        </Tappable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.chips}
      >
        {filters.map((filter) => {
          const selected = filter.key === activeFilter;
          return (
            <PillButton
              key={filter.key}
              testID={`filter-${filter.key}`}
              label={filter.label}
              selected={selected}
              onPress={() => onSelectFilter(selected ? 'all' : filter.key)}
            />
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.headerSurface,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    gap: spacing.lg,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    gap: spacing.xs,
  },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 34,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.inputSurface,
    paddingLeft: spacing.md,
  },
  input: {
    flex: 1,
    fontSize: 17,
    color: colors.textPrimary,
    paddingVertical: spacing.xs,
  },
  clear: {
    minHeight: 34,
  },
  cancel: {
    paddingVertical: spacing.sm,
    paddingLeft: spacing.sm,
    paddingRight: spacing.sm,
    justifyContent: 'center',
  },
  cancelLabel: {
    fontSize: 15,
    color: colors.textPrimary,
  },
  chips: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
});
