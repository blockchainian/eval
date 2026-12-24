import { StyleSheet, Text } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { Icon } from '@/components/ui/icon';
import { radius, spacing } from '@/theme';

export interface SearchBarButtonProps {
  placeholder: string;
  onPress: () => void;
}

/** Looks like a search field, but opens the results screen where typing happens. */
export function SearchBarButton({ placeholder, onPress }: SearchBarButtonProps) {
  return (
    <HapticPressable
      testID="search-bar"
      accessibilityLabel={placeholder}
      onPress={onPress}
      style={styles.searchBar}
    >
      <Icon name="search" size={22} color="#000000" />
      <Text style={styles.placeholder}>{placeholder}</Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  searchBar: {
    minHeight: 48,
    marginHorizontal: spacing.lg,
    paddingLeft: 17,
    paddingRight: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  placeholder: {
    flex: 1,
    fontSize: 16,
    color: '#000000',
  },
});
