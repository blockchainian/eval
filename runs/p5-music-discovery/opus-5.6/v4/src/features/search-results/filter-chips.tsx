import { ScrollView, StyleSheet, Text } from 'react-native';
import { PressableScale } from '@/components/ui/pressable-scale';
import { playSelectionHaptic } from '@/lib/haptics';
import { colors, spacing } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

export interface FilterChipsProps {
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onSelectFilter: (filter: SearchFilterKey) => void;
}

export function FilterChips({
  filters,
  activeFilter,
  onSelectFilter,
}: FilterChipsProps) {
  return (
    <ScrollView
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      style={styles.strip}
      contentContainerStyle={styles.stripContent}
    >
      {filters.map(({ key, label }) => {
        const isActive = key === activeFilter;

        return (
          <PressableScale
            key={key}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: isActive }}
            hitSlop={{ top: 6, bottom: 6 }}
            onPress={() => {
              playSelectionHaptic();
              onSelectFilter(isActive ? 'all' : key);
            }}
            style={[styles.chip, isActive && styles.activeChip]}
          >
            <Text style={[styles.label, isActive && styles.activeLabel]}>
              {label}
            </Text>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexGrow: 0,
    minHeight: 44,
  },
  stripContent: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: spacing.lg,
  },
  chip: {
    minWidth: 44,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: 16,
    borderCurve: 'continuous',
    backgroundColor: colors.filterPill,
  },
  activeChip: {
    backgroundColor: colors.accent,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  activeLabel: {
    color: colors.onAccent,
  },
});
