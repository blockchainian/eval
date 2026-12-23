import { StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { Icon } from '@/components/ui/icon';
import { colors, layout, radius, typography } from '@/theme';

interface SearchBarLinkProps {
  placeholder: string;
}

/** Looks like a search field and opens the search results screen. */
export function SearchBarLink({ placeholder }: SearchBarLinkProps) {
  return (
    <HapticPressable
      accessibilityLabel={placeholder}
      onPress={() => router.push('/search/results')}
      style={styles.bar}
    >
      <Icon name="search" size={22} color={colors.textOnLight} />
      <Text style={styles.placeholder}>{placeholder}</Text>
    </HapticPressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: layout.screenPadding,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    backgroundColor: colors.searchBar,
  },
  placeholder: {
    ...typography.body,
    flex: 1,
    color: colors.textOnLight,
  },
});
