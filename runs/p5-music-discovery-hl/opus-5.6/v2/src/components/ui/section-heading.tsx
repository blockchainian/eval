import { StyleSheet, Text } from 'react-native';
import { colors, typography } from '@/theme';

interface SectionHeadingProps {
  title: string;
}

export function SectionHeading({ title }: SectionHeadingProps) {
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
  },
});
