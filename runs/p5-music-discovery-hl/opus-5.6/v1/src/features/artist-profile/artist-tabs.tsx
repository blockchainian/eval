import { ScrollView, StyleSheet, Text } from 'react-native';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { colors, spacing, typography } from '@/theme';

export interface ArtistTabsProps {
  tabs: string[];
  activeTab: string | undefined;
  onSelectTab: (tab: string) => void;
}

export function ArtistTabs({ tabs, activeTab, onSelectTab }: ArtistTabsProps) {
  return (
    <ScrollView
      horizontal
      accessibilityRole="tablist"
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.tabs}
    >
      {tabs.map((tab) => {
        const isActive = tab === activeTab;

        return (
          <FeedbackPressable
            key={tab}
            testID={`artist-tab-${tab.toLowerCase()}`}
            accessibilityRole="tab"
            accessibilityLabel={tab}
            accessibilityState={{ selected: isActive }}
            hitSlop={{ left: 12, right: 12 }}
            onPress={() => onSelectTab(tab)}
            style={[styles.tab, isActive && styles.activeTab]}
          >
            <Text style={[styles.label, isActive && styles.activeLabel]}>
              {tab}
            </Text>
          </FeedbackPressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tabs: {
    gap: spacing.xxl,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  tab: {
    minHeight: 40,
    paddingTop: spacing.xs,
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: colors.accent,
  },
  label: {
    ...typography.body,
    color: colors.textSecondary,
  },
  activeLabel: {
    ...typography.bodyStrong,
    color: colors.textPrimary,
  },
});
