import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { colors, spacing } from '@/theme';

export interface ArtistTabBarProps {
  tabNames: string[];
  activeTabName: string;
  onSelectTab: (tabName: string) => void;
}

export function ArtistTabBar({
  tabNames,
  activeTabName,
  onSelectTab,
}: ArtistTabBarProps) {
  return (
    <View accessibilityRole="tablist" style={styles.tabRow}>
      {tabNames.map((tabName) => {
        const isActive = tabName === activeTabName;

        return (
          <PressableFeedback
            key={tabName}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            onPress={() => {
              onSelectTab(tabName);
            }}
            hitSlop={{ left: 10, right: 10 }}
            style={styles.tab}
          >
            <View style={[styles.underline, isActive && styles.activeUnderline]}>
              <Text style={[styles.label, isActive && styles.activeLabel]}>
                {tabName}
              </Text>
            </View>
          </PressableFeedback>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabRow: {
    flexDirection: 'row',
    gap: 25,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.lg,
  },
  tab: {
    minHeight: 44,
    justifyContent: 'center',
  },
  underline: {
    paddingBottom: 7,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeUnderline: {
    borderBottomColor: colors.accent,
  },
  label: {
    color: colors.textSecondary,
    fontSize: 15,
    fontWeight: '500',
  },
  activeLabel: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
});
