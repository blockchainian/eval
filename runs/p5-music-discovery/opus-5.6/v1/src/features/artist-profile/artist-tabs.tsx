import { StyleSheet, Text, View } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors, spacing, typography } from '@/theme';

export interface ArtistTabsProps {
  tabLabels: string[];
  activeTab: string;
  onSelectTab: (tabLabel: string) => void;
}

export function ArtistTabs({ tabLabels, activeTab, onSelectTab }: ArtistTabsProps) {
  return (
    <View accessibilityRole="tablist" style={styles.tabList}>
      {tabLabels.map((tabLabel) => {
        const isActive = tabLabel === activeTab;

        return (
          <HapticPressable
            key={tabLabel}
            testID={`artist-tab-${tabLabel}`}
            accessibilityRole="tab"
            accessibilityLabel={tabLabel}
            accessibilityState={{ selected: isActive }}
            hitSlop={{ bottom: 8, left: 12, right: 12 }}
            onPress={() => onSelectTab(tabLabel)}
            style={styles.tab}
          >
            <Text style={[styles.label, isActive && styles.activeLabel]}>{tabLabel}</Text>
            {isActive ? <View style={styles.underline} /> : null}
          </HapticPressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabList: {
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.xxl,
  },
  tab: {
    minHeight: 40,
    paddingTop: 11,
    paddingRight: 1,
    paddingBottom: 9,
  },
  label: {
    ...typography.rowTitle,
    color: colors.textSecondary,
  },
  activeLabel: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  underline: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    height: 2,
    backgroundColor: colors.accent,
  },
});
