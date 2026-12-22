import { useRef, type ComponentRef } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { IconButton } from '@/components/ui/icon-button';
import { colors, radius, spacing, typography } from '@/theme';

export interface SearchInputBarProps {
  searchText: string;
  placeholder: string | undefined;
  shouldAutoFocus: boolean;
  onChangeSearchText: (searchText: string) => void;
  onCancel: () => void;
}

export function SearchInputBar({
  searchText,
  placeholder,
  shouldAutoFocus,
  onChangeSearchText,
  onCancel,
}: SearchInputBarProps) {
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  function clearSearchText() {
    onChangeSearchText('');
    inputRef.current?.focus();
  }

  return (
    <View style={styles.bar}>
      <View style={styles.field}>
        <TextInput
          ref={inputRef}
          testID="search-input"
          accessibilityLabel="Search"
          value={searchText}
          onChangeText={onChangeSearchText}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          autoFocus={shouldAutoFocus}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          keyboardAppearance="dark"
          selectionColor={colors.accent}
          hitSlop={{ top: 6, bottom: 6 }}
          style={styles.input}
        />

        {searchText.length > 0 ? (
          <IconButton
            testID="clear-search-button"
            accessibilityLabel="Clear search"
            symbolName="xmark"
            symbolSize={16}
            tintColor={colors.textSecondary}
            onPress={clearSearchText}
            style={styles.clearButton}
          />
        ) : null}
      </View>

      <FeedbackPressable
        testID="cancel-search-button"
        accessibilityLabel="Cancel"
        hitSlop={6}
        onPress={onCancel}
        style={styles.cancelButton}
      >
        <Text style={styles.cancelLabel}>Cancel</Text>
      </FeedbackPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
  },
  field: {
    flex: 1,
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.surfaceInput,
  },
  input: {
    ...typography.body,
    flex: 1,
    paddingLeft: 11,
    paddingVertical: spacing.xs,
    color: colors.textPrimary,
  },
  clearButton: {
    // The 44 pt target overlaps the 32 pt field without stretching it.
    width: 36,
    marginVertical: -6,
  },
  cancelButton: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  cancelLabel: {
    ...typography.caption,
    color: colors.textPrimary,
  },
});
