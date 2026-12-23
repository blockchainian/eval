import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { colors, spacing } from '@/theme';

interface ArtistContentTabsProps {
  tabLabels: string[];
  selectedTabLabel: string | undefined;
  onSelectTab: (tabLabel: string) => void;
}

export function ArtistContentTabs({
  tabLabels,
  selectedTabLabel,
  onSelectTab,
}: ArtistContentTabsProps) {
  return (
    <ScrollView
      horizontal
      accessibilityRole="tablist"
      contentContainerStyle={styles.tabStrip}
      showsHorizontalScrollIndicator={false}
    >
      {tabLabels.map((tabLabel) => {
        const isSelected = tabLabel === selectedTabLabel;

        return (
          <PressableFeedback
            key={tabLabel}
            accessibilityLabel={tabLabel}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            haptic="selection"
            onPress={() => {
              onSelectTab(tabLabel);
            }}
            style={styles.tab}
          >
            <Text
              style={[styles.tabLabel, isSelected && styles.selectedTabLabel]}
            >
              {tabLabel}
            </Text>

            {isSelected ? <View style={styles.selectedUnderline} /> : null}
          </PressableFeedback>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tabStrip: {
    gap: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  tab: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    color: colors.textSecondary,
    fontSize: 15,
    fontWeight: '600',
  },
  selectedTabLabel: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  selectedUnderline: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    height: 3,
    borderRadius: 1.5,
    borderCurve: 'continuous',
    backgroundColor: colors.accent,
  },
});
