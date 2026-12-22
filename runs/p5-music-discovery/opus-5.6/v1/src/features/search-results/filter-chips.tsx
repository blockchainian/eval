import { ScrollView, StyleSheet, Text } from 'react-native';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { colors, layout, spacing, typography } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

export interface FilterChipsProps {
  filters: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onChangeFilter: (filter: SearchFilterKey) => void;
}

export function FilterChips({
  filters,
  activeFilter,
  onChangeFilter,
}: FilterChipsProps) {
  return (
    <ScrollView
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      style={styles.chipStrip}
      contentContainerStyle={styles.chipRow}
    >
      {filters.map((filter) => {
        const isActive = filter.key === activeFilter;

        return (
          <FeedbackPressable
            key={filter.key}
            accessibilityLabel={filter.label}
            accessibilityState={{ selected: isActive }}
            hapticFeedback="selection"
            hitSlop={{ top: 6, bottom: 6 }}
            onPress={() => onChangeFilter(isActive ? 'all' : filter.key)}
            style={[styles.chip, isActive && styles.activeChip]}
          >
            <Text
              maxFontSizeMultiplier={1.6}
              style={[styles.chipLabel, isActive && styles.activeChipLabel]}
            >
              {filter.label}
            </Text>
          </FeedbackPressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chipStrip: {
    flexGrow: 0,
    // Reserves the strip so the header does not jump when filters arrive.
    minHeight: layout.minimumTouchTarget,
  },
  chipRow: {
    gap: 8,
    paddingHorizontal: layout.screenGutter,
    paddingVertical: 6,
  },
  chip: {
    minHeight: 32,
    minWidth: layout.minimumTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: 16,
    borderCurve: 'continuous',
    backgroundColor: colors.filterChip,
  },
  activeChip: {
    backgroundColor: colors.accent,
  },
  chipLabel: {
    ...typography.caption,
    color: colors.textPrimary,
  },
  activeChipLabel: {
    color: colors.textOnLight,
  },
});
