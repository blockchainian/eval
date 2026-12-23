import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors, layout } from '@/theme';

interface ArtistTabBarProps {
  tabs: string[];
  activeTab: string;
  onChangeTab: (tab: string) => void;
}

export function ArtistTabBar({ tabs, activeTab, onChangeTab }: ArtistTabBarProps) {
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
          <HapticPressable
            key={tab}
            accessibilityRole="tab"
            accessibilityLabel={tab}
            accessibilityState={{ selected: isActive }}
            hitSlop={{ left: 6, right: 6 }}
            onPress={() => onChangeTab(tab)}
            style={styles.tab}
          >
            <Text style={[styles.label, isActive && styles.activeLabel]}>{tab}</Text>
            {isActive && <View style={styles.activeUnderline} />}
          </HapticPressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tabs: {
    gap: 24,
    paddingHorizontal: layout.screenPadding,
  },
  tab: {
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
  },
  label: {
    fontSize: 15.5,
    color: colors.textSecondary,
  },
  activeLabel: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  activeUnderline: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 4,
    height: 2,
    backgroundColor: colors.activeTrack,
  },
});
