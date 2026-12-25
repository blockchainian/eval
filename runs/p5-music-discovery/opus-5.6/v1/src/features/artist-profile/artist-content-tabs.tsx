import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '@/components/ui/pressable-scale';
import { playSelectionHaptic } from '@/lib/haptics';
import { colors, spacing } from '@/theme';

export interface ArtistContentTabsProps {
  tabs: string[];
  activeTab: string | undefined;
  onSelectTab: (tab: string) => void;
}

export function ArtistContentTabs({
  tabs,
  activeTab,
  onSelectTab,
}: ArtistContentTabsProps) {
  return (
    <ScrollView
      horizontal
      accessibilityRole="tablist"
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.tabStrip}
    >
      {tabs.map((tab) => {
        const isActive = tab === activeTab;

        return (
          <PressableScale
            key={tab}
            accessibilityRole="tab"
            accessibilityLabel={tab}
            accessibilityState={{ selected: isActive }}
            onPress={() => {
              playSelectionHaptic();
              onSelectTab(tab);
            }}
            style={styles.tab}
          >
            <Text style={[styles.label, isActive && styles.activeLabel]}>
              {tab}
            </Text>
            {isActive ? <View style={styles.underline} /> : null}
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tabStrip: {
    gap: spacing.xxl,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  tab: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  activeLabel: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  underline: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: colors.accent,
  },
});
