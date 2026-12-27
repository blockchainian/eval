import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors, spacing, typography } from '@/theme';

export interface ArtistTabListProps {
  tabs: string[];
  selectedTab: string;
  onSelectTab: (tab: string) => void;
}

export function ArtistTabList({ tabs, selectedTab, onSelectTab }: ArtistTabListProps) {
  return (
    <ScrollView
      horizontal
      accessibilityRole="tablist"
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.tabList}
    >
      {tabs.map((tab) => {
        const isSelected = tab === selectedTab;

        return (
          <HapticPressable
            key={tab}
            accessibilityRole="tab"
            accessibilityLabel={tab}
            accessibilityState={{ selected: isSelected }}
            hitSlop={{ top: 0, bottom: 8, left: 12, right: 12 }}
            onPress={() => onSelectTab(tab)}
            style={styles.tab}
          >
            <Text style={[styles.tabLabel, isSelected && styles.selectedTabLabel]}>{tab}</Text>
            <View style={[styles.underline, isSelected && styles.selectedUnderline]} />
          </HapticPressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tabList: {
    gap: 25,
    paddingHorizontal: spacing.lg,
  },
  tab: {
    minHeight: 40,
    justifyContent: 'flex-end',
  },
  tabLabel: {
    ...typography.body,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  selectedTabLabel: {
    ...typography.tileTitle,
    color: colors.textPrimary,
  },
  underline: {
    height: 2,
    marginTop: 7,
  },
  selectedUnderline: {
    backgroundColor: colors.accent,
  },
});
