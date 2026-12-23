import * as Haptics from 'expo-haptics';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '@/theme';

export interface ArtistTabStripProps {
  tabs: string[];
  selectedTab: string;
  onSelectTab: (tab: string) => void;
}

export function ArtistTabStrip({
  tabs,
  selectedTab,
  onSelectTab,
}: ArtistTabStripProps) {
  function selectTab(tab: string) {
    void Haptics.selectionAsync();
    onSelectTab(tab);
  }

  return (
    <ScrollView
      horizontal
      accessibilityRole="tablist"
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.strip}
    >
      {tabs.map((tab) => {
        const isSelected = tab === selectedTab;

        return (
          <Pressable
            key={tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            hitSlop={{ left: spacing.sm, right: spacing.sm }}
            onPress={() => selectTab(tab)}
            style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
          >
            <Text style={[styles.label, isSelected && styles.selectedLabel]}>
              {tab}
            </Text>
            <View
              style={[styles.underline, isSelected && styles.selectedUnderline]}
            />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: {
    gap: spacing.xxl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  tab: {
    minHeight: 44,
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  pressed: {
    opacity: 0.6,
  },
  label: {
    ...typography.body,
    color: colors.textSecondary,
  },
  selectedLabel: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  underline: {
    height: 3,
    borderRadius: 1.5,
  },
  selectedUnderline: {
    backgroundColor: colors.accent,
  },
});
