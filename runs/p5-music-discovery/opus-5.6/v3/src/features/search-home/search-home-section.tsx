import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, typography } from '@/theme';

interface SearchHomeSectionProps {
  heading: string;
  children: ReactNode;
}

export function SearchHomeSection({
  heading,
  children,
}: SearchHomeSectionProps) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>
        {heading}
      </Text>

      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 14,
  },
  heading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
});
