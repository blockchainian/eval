import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';
import { triggerLightHaptic, triggerSelectionHaptic } from '@/lib/haptics';
import { colors, radius, spacing } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

interface SearchHeaderProps {
  query: string;
  onChangeQuery: (nextQuery: string) => void;
  onClearQuery: () => void;
  onCancel: () => void;
  shouldAutoFocus: boolean;
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onSelectFilter: (nextFilter: SearchFilterKey) => void;
}

export function SearchHeader({
  query,
  onChangeQuery,
  onClearQuery,
  onCancel,
  shouldAutoFocus,
  filters,
  activeFilter,
  onSelectFilter,
}: SearchHeaderProps) {
  function handleClearPress() {
    triggerLightHaptic();
    onClearQuery();
  }

  function handleCancelPress() {
    triggerLightHaptic();
    onCancel();
  }

  function handleFilterPress(optionKey: Exclude<SearchFilterKey, 'all'>) {
    triggerSelectionHaptic();
    const nextFilter: SearchFilterKey =
      activeFilter === optionKey ? 'all' : optionKey;
    onSelectFilter(nextFilter);
  }

  return (
    <SafeAreaView style={styles.headerContainer} edges={['top']}>
      <View style={styles.searchRow}>
        <View style={styles.inputContainer}>
          <TextInput
            testID="search-results-input"
            accessibilityLabel="Search songs, artists, albums, playlists"
            value={query}
            onChangeText={onChangeQuery}
            placeholder="What do you want to listen to?"
            placeholderTextColor={colors.textSecondary}
            returnKeyType="search"
            autoFocus={shouldAutoFocus}
            autoCorrect={false}
            autoCapitalize="none"
            selectionColor={colors.accent}
            style={styles.textInput}
          />

          {query.length > 0 ? (
            <Pressable
              testID="search-results-clear-button"
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={10}
              onPress={handleClearPress}
              style={styles.clearButton}
            >
              <SymbolView
                name="xmark"
                tintColor={colors.textSecondary}
                size={15}
              />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          testID="search-results-cancel-button"
          accessibilityRole="button"
          accessibilityLabel="Cancel search"
          onPress={handleCancelPress}
          style={({ pressed }) => [
            styles.cancelButton,
            pressed && styles.cancelButtonPressed,
          ]}
        >
          <Text style={styles.cancelLabel}>Cancel</Text>
        </Pressable>
      </View>

      {filters.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.chipsContent}
          style={styles.chipsScroll}
        >
          {filters.map((option) => {
            const isActive = activeFilter === option.key;
            return (
              <Pressable
                key={option.key}
                testID={`search-filter-chip-${option.key}`}
                accessibilityRole="button"
                accessibilityLabel={option.label}
                accessibilityState={{ selected: isActive }}
                hitSlop={{ top: 6, bottom: 6 }}
                onPress={() => handleFilterPress(option.key)}
                style={({ pressed }) => [
                  styles.chip,
                  isActive ? styles.chipActive : styles.chipInactive,
                  pressed && styles.chipPressed,
                ]}
              >
                <Text
                  style={[
                    styles.chipLabel,
                    isActive
                      ? styles.chipLabelActive
                      : styles.chipLabelInactive,
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    backgroundColor: colors.searchHeader,
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  inputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.searchInput,
    height: 36,
    borderRadius: 8,
    borderCurve: 'continuous',
    paddingHorizontal: 10,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '400',
    color: colors.textPrimary,
    paddingVertical: 0,
  },
  clearButton: {
    marginLeft: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  cancelButtonPressed: {
    opacity: 0.7,
  },
  cancelLabel: {
    fontSize: 15,
    fontWeight: '400',
    color: colors.textPrimary,
  },
  chipsScroll: {
    marginTop: 6,
  },
  chipsContent: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  chip: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipInactive: {
    backgroundColor: colors.chipSurface,
  },
  chipActive: {
    backgroundColor: colors.accent,
  },
  chipPressed: {
    opacity: 0.85,
  },
  chipLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  chipLabelInactive: {
    color: colors.textPrimary,
  },
  chipLabelActive: {
    color: colors.textDark,
  },
});
