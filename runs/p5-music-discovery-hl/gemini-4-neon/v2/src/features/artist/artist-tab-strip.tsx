import { StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '@/components/ui/pressable-scale';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { colors, layout, spacing } from '@/theme';

export interface ArtistTabStripProps {
  tabs: string[];
  activeTab: string;
  onSelectTab: (tabName: string) => void;
}

export function ArtistTabStrip({
  tabs,
  activeTab,
  onSelectTab,
}: ArtistTabStripProps) {
  return (
    <View style={styles.tabRow} accessibilityRole="tablist">
      {tabs.map((tabName) => {
        const isSelected = tabName === activeTab;

        return (
          <PressableScale
            key={tabName}
            testID={`artist-tab-${tabName.toLowerCase()}`}
            accessibilityRole="tab"
            accessibilityLabel={tabName}
            accessibilityState={{ selected: isSelected }}
            hitSlop={6}
            onPress={() => {
              triggerSelectionHaptic();
              onSelectTab(tabName);
            }}
            style={styles.tabButton}
          >
            <Text style={[styles.tabLabel, isSelected && styles.activeTabLabel]}>
              {tabName}
            </Text>
            <View
              style={[
                styles.indicatorBar,
                isSelected && styles.activeIndicatorBar,
              ]}
            />
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.screenHorizontalPadding,
    marginTop: spacing.md,
    gap: spacing.xxl,
  },
  tabButton: {
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
    paddingTop: spacing.xs,
  },
  tabLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  activeTabLabel: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  indicatorBar: {
    height: 2.5,
    marginTop: 8,
    backgroundColor: 'transparent',
    borderRadius: 2,
  },
  activeIndicatorBar: {
    backgroundColor: colors.accent,
  },
});
