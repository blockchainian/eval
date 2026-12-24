import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors, spacing } from '@/theme';

export interface SearchResultRowProps {
  artwork: ReactNode;
  title: string;
  titleBadge?: ReactNode;
  subtitle: string;
  onPress?: () => void;
  children: ReactNode;
}

export function SearchResultRow({
  artwork,
  title,
  titleBadge,
  subtitle,
  onPress,
  children,
}: SearchResultRowProps) {
  const summary = (
    <>
      {artwork}
      <View style={styles.text}>
        <View style={styles.titleLine}>
          <Text numberOfLines={1} style={styles.title}>
            {title}
          </Text>
          {titleBadge}
        </View>
        <Text numberOfLines={1} style={styles.subtitle}>
          {subtitle}
        </Text>
      </View>
    </>
  );

  return (
    <View style={styles.row}>
      {onPress ? (
        <HapticPressable
          accessibilityLabel={`${title}, ${subtitle}`}
          onPress={onPress}
          style={styles.summary}
        >
          {summary}
        </HapticPressable>
      ) : (
        <View style={styles.summary}>{summary}</View>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  text: {
    flex: 1,
    gap: 3,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  title: {
    flexShrink: 1,
    color: colors.textPrimary,
    fontSize: 16,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
  },
});
