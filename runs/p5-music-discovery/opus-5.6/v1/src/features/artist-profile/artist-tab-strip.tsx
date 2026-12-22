import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { FeedbackPressable } from '@/components/ui/feedback-pressable';
import { colors, layout, spacing, typography } from '@/theme';

export interface ArtistTabStripProps {
  tabs: string[];
  activeTab: string | undefined;
  onChangeTab: (tab: string) => void;
}

export function ArtistTabStrip({
  tabs,
  activeTab,
  onChangeTab,
}: ArtistTabStripProps) {
  return (
    <ScrollView
      horizontal
      accessibilityRole="tablist"
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.strip}
    >
      {tabs.map((tab) => {
        const isActive = tab === activeTab;

        return (
          <FeedbackPressable
            key={tab}
            accessibilityLabel={tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            hapticFeedback="selection"
            onPress={() => onChangeTab(tab)}
            style={styles.tab}
          >
            <Text style={[styles.tabLabel, isActive && styles.activeTabLabel]}>
              {tab}
            </Text>
            {isActive ? <View style={styles.underline} /> : null}
          </FeedbackPressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: {
    gap: spacing.md,
    paddingHorizontal: layout.screenGutter - spacing.xs,
  },
  tab: {
    minWidth: layout.minimumTouchTarget,
    minHeight: layout.minimumTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  tabLabel: {
    ...typography.body,
    color: colors.textSecondary,
  },
  activeTabLabel: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  underline: {
    position: 'absolute',
    right: spacing.xs,
    bottom: 4,
    left: spacing.xs,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: colors.accent,
  },
});
