import { StyleSheet, Text, View } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors } from '@/theme';

export interface ArtistTabsProps {
  tabs: string[];
  activeTab: string;
  onSelectTab: (tab: string) => void;
}

export function ArtistTabs({ tabs, activeTab, onSelectTab }: ArtistTabsProps) {
  return (
    <View accessibilityRole="tablist" style={styles.tabs}>
      {tabs.map((tab) => {
        const isActive = tab === activeTab;
        return (
          <HapticPressable
            key={tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            hitSlop={{ top: 5, bottom: 5, left: 8, right: 8 }}
            onPress={() => onSelectTab(tab)}
            style={[styles.tab, isActive && styles.activeTab]}
          >
            <Text style={[styles.label, isActive && styles.activeLabel]}>{tab}</Text>
          </HapticPressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    gap: 26,
    paddingHorizontal: 16,
    marginTop: 6,
  },
  tab: {
    minHeight: 34,
    paddingTop: 5,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: colors.accent,
  },
  label: {
    color: colors.textSecondary,
    fontSize: 16,
    fontWeight: '500',
  },
  activeLabel: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
});
