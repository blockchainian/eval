import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, layout, spacing, typography } from '@/theme';

export interface PlaceholderTabScreenProps {
  heading: string;
}

export function PlaceholderTabScreen({ heading }: PlaceholderTabScreenProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.md }]}>
      <Text accessibilityRole="header" style={styles.heading}>
        {heading}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: layout.screenGutter,
    backgroundColor: colors.background,
  },
  heading: {
    ...typography.screenTitle,
    color: colors.textPrimary,
  },
});
