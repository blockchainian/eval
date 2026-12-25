import { StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { Icon } from '@/components/ui/icon';
import { colors, spacing } from '@/theme';

export interface SearchInputBarProps {
  searchText: string;
  autoFocus: boolean;
  onChangeSearchText: (searchText: string) => void;
}

export function SearchInputBar({ searchText, autoFocus, onChangeSearchText }: SearchInputBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.field}>
        <TextInput
          testID="search-input"
          accessibilityLabel="Search"
          value={searchText}
          onChangeText={onChangeSearchText}
          autoFocus={autoFocus}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          keyboardAppearance="dark"
          selectionColor={colors.accent}
          hitSlop={6}
          style={styles.input}
        />
        {searchText !== '' ? (
          <HapticPressable
            testID="clear-search"
            accessibilityLabel="Clear search"
            hitSlop={6}
            onPress={() => onChangeSearchText('')}
            style={styles.clearButton}
          >
            <Icon name="close" size={15} color={colors.textSecondary} />
          </HapticPressable>
        ) : null}
      </View>

      <HapticPressable
        testID="cancel-search"
        accessibilityLabel="Cancel"
        hitSlop={{ top: 6, bottom: 6, right: 16 }}
        onPress={() => router.dismissTo('/search')}
        style={styles.cancelButton}
      >
        <Text style={styles.cancelLabel}>Cancel</Text>
      </HapticPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  field: {
    flex: 1,
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    borderCurve: 'continuous',
    backgroundColor: colors.searchField,
  },
  input: {
    flex: 1,
    paddingLeft: 11,
    paddingVertical: 0,
    fontSize: 16,
    color: colors.textPrimary,
  },
  clearButton: {
    width: 36,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    minWidth: 44,
    minHeight: 32,
    justifyContent: 'center',
    paddingLeft: 14,
  },
  cancelLabel: {
    fontSize: 13,
    color: colors.textPrimary,
  },
});
