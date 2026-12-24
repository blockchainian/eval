import { StyleSheet, Text } from 'react-native';
import { colors, spacing, typography } from '@/theme';

export function SectionHeading({ title }: { title: string }) {
  return (
    <Text accessibilityRole="header" style={styles.heading}>
      {title}
    </Text>
  );
}

const styles = StyleSheet.create({
  heading: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
});
