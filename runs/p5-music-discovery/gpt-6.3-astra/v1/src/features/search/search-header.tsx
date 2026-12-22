import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, type TextInputInstance, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '@/theme';
import type { SearchFilterKey, SearchFilterOption } from '@/types/music';

interface SearchHeaderProps {
  query: string;
  autoFocus: boolean;
  onChange: (query: string) => void;
  filters?: SearchFilterOption[];
  activeFilter: SearchFilterKey;
  onFilter: (key: SearchFilterKey) => void;
  onCancel: () => void;
}

export function SearchHeader({
  query, autoFocus, onChange, filters, activeFilter, onFilter, onCancel,
}: SearchHeaderProps) {
  const input = useRef<TextInputInstance>(null);

  return (
    <SafeAreaView edges={['top']} style={styles.panel}>
      <View style={styles.row}>
        <View style={styles.field}>
          <View pointerEvents="none" style={styles.fieldBackground} />
          <SymbolView name="magnifyingglass" size={17} tintColor={colors.textPrimary} />
          <TextInput
            ref={input}
            accessibilityLabel="Search"
            accessibilityRole="search"
            autoFocus={autoFocus}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            value={query}
            onChangeText={onChange}
            style={styles.input}
          />
          {!!query && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={() => {
                onChange('');
                input.current?.focus();
              }}
              style={({ pressed }) => [styles.clear, pressed && styles.pressed]}
            >
              <SymbolView name="xmark" size={17} weight="semibold" tintColor={colors.textPrimary} />
            </Pressable>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel"
          onPress={onCancel}
          style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
        >
          <Text style={styles.label}>Cancel</Text>
        </Pressable>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.filters}
      >
        {filters?.map(({ key, label }) => {
          const selected = key === activeFilter;

          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              hitSlop={{ top: 6, bottom: 6 }}
              onPress={() => {
                void Haptics.selectionAsync();
                onFilter(selected ? 'all' : key);
              }}
              style={({ pressed }) => [
                styles.chip, selected && styles.selected, pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.chipLabel, selected && styles.selectedLabel]}>{label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: colors.surfaceElevated, paddingBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 12, paddingTop: 4 },
  field: {
    flex: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: 10, gap: 8,
  },
  fieldBackground: {
    ...StyleSheet.absoluteFill, top: 6, bottom: 6,
    backgroundColor: '#373438', borderRadius: 8, borderCurve: 'continuous',
  },
  input: { flex: 1, color: colors.textPrimary, fontSize: 16, fontWeight: '500', minHeight: 44, paddingVertical: 6 },
  clear: { width: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  cancel: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  label: { color: colors.textPrimary, fontSize: 15, fontWeight: '500' },
  filters: { paddingHorizontal: 16, paddingVertical: 6, gap: 8, minHeight: 44 },
  chip: {
    minHeight: 32, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 16,
    borderCurve: 'continuous', backgroundColor: '#403E41',
  },
  chipLabel: { color: colors.textPrimary, fontSize: 13, fontWeight: '500' },
  selected: { backgroundColor: colors.accent },
  selectedLabel: { color: colors.background },
  pressed: { opacity: 0.6 },
});
