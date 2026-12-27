import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { CloseIcon } from '@/components/ui/icons';
import { PillButton } from '@/components/ui/pill-button';
import { discoverQueryOptions } from '@/lib/api/catalog-queries';
import { colors, spacing, typography } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

export interface SearchHeaderProps {
  queryText: string;
  onChangeQueryText: (queryText: string) => void;
  shouldAutoFocus: boolean;
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onToggleFilter: (filter: SearchFilterKey) => void;
}

export function SearchHeader({
  queryText,
  onChangeQueryText,
  shouldAutoFocus,
  filters,
  activeFilter,
  onToggleFilter,
}: SearchHeaderProps) {
  const { top } = useSafeAreaInsets();
  const { data: discover } = useQuery(discoverQueryOptions());

  return (
    <View style={[styles.header, { paddingTop: top + spacing.sm }]}>
      <View style={styles.inputRow}>
        <View style={styles.inputField}>
          <TextInput
            accessibilityRole="search"
            accessibilityLabel="Search"
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus={shouldAutoFocus}
            hitSlop={{ top: 6, bottom: 6 }}
            keyboardAppearance="dark"
            onChangeText={onChangeQueryText}
            placeholder={discover?.searchPlaceholder}
            placeholderTextColor={colors.textSecondary}
            returnKeyType="search"
            selectionColor={colors.accent}
            style={styles.input}
            value={queryText}
          />

          {queryText.length > 0 ? (
            <HapticPressable
              accessibilityLabel="Clear search"
              hitSlop={{ top: 6, bottom: 6, left: 2, right: 6 }}
              onPress={() => onChangeQueryText('')}
              style={styles.clearButton}
            >
              <CloseIcon size={17} />
            </HapticPressable>
          ) : null}
        </View>

        <HapticPressable
          accessibilityLabel="Cancel"
          hitSlop={{ top: 14, bottom: 14, left: 6, right: spacing.lg }}
          onPress={() => router.dismissTo('/search')}
        >
          <Text style={styles.cancelLabel}>Cancel</Text>
        </HapticPressable>
      </View>

      <ScrollView
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {filters.map((filter) => (
          <PillButton
            key={filter.key}
            label={filter.label}
            selected={filter.key === activeFilter}
            onPress={() => onToggleFilter(filter.key)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.headerBackground,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: spacing.lg,
  },
  inputField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 32,
    borderRadius: 6,
    borderCurve: 'continuous',
    backgroundColor: colors.inputBackground,
  },
  input: {
    ...typography.body,
    flex: 1,
    paddingVertical: 0,
    paddingLeft: 11,
    color: colors.textPrimary,
  },
  clearButton: {
    width: 36,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelLabel: {
    ...typography.caption,
    color: colors.textPrimary,
  },
  filterRow: {
    minHeight: 48,
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
});
