import { useRef } from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';
import { SymbolView } from 'expo-symbols';
import { IconButton } from '@/components/ui/icon-button';
import { colors, layout, spacing } from '@/theme';

export interface SearchFieldProps {
  searchText: string;
  placeholder: string | undefined;
  shouldAutoFocus: boolean;
  onChangeSearchText: (searchText: string) => void;
}

export function SearchField({
  searchText,
  placeholder,
  shouldAutoFocus,
  onChangeSearchText,
}: SearchFieldProps) {
  const inputRef = useRef<TextInputInstance>(null);

  function clearSearchText() {
    onChangeSearchText('');
    inputRef.current?.focus();
  }

  return (
    // The visible field is 32 pt tall inside a 44 pt touch area.
    <View style={styles.touchArea}>
      <View pointerEvents="none" style={styles.fieldBackground} />
      <SymbolView
        name="magnifyingglass"
        size={16}
        tintColor={colors.textSecondary}
      />

      <TextInput
        ref={inputRef}
        accessibilityLabel="Search"
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus={shouldAutoFocus}
        keyboardAppearance="dark"
        maxFontSizeMultiplier={1.4}
        onChangeText={onChangeSearchText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        returnKeyType="search"
        selectionColor={colors.accent}
        style={styles.input}
        testID="search-input"
        value={searchText}
      />

      {searchText.length > 0 ? (
        <IconButton
          accessibilityLabel="Clear search"
          onPress={clearSearchText}
          symbolName="xmark"
          symbolSize={16}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  touchArea: {
    flex: 1,
    height: layout.minimumTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: 10,
  },
  fieldBackground: {
    position: 'absolute',
    top: 6,
    right: 0,
    bottom: 6,
    left: 0,
    borderRadius: 8,
    borderCurve: 'continuous',
    backgroundColor: colors.searchField,
  },
  input: {
    flex: 1,
    height: layout.minimumTouchTarget,
    padding: 0,
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '500',
  },
});
