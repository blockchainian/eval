import { Pressable, StyleSheet, Text, View } from 'react-native';
import { triggerSelectionHaptic } from '@/lib/feedback/haptics';
import { colors, spacing, typography } from '@/theme';

export interface ArtistTabStripProps {
  tabs: string[];
  activeTab: string;
  onSelectTab: (tab: string) => void;
}

export function ArtistTabStrip({
  tabs,
  activeTab,
  onSelectTab,
}: ArtistTabStripProps) {
  const handleSelectTab = (tab: string) => {
    if (tab === activeTab) {
      return;
    }

    triggerSelectionHaptic();
    onSelectTab(tab);
  };

  return (
    <View style={styles.container} accessibilityRole="tablist">
      {tabs.map((tab) => {
        const isActive = tab === activeTab;

        return (
          <Pressable
            key={tab}
            testID={`artist-tab-${tab.toLowerCase()}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
            onPress={() => handleSelectTab(tab)}
            style={({ pressed }) => [
              styles.tabButton,
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={[
                styles.tabLabel,
                isActive ? styles.tabLabelActive : styles.tabLabelInactive,
              ]}
              numberOfLines={1}
            >
              {tab}
            </Text>

            <View
              style={[
                styles.indicator,
                isActive ? styles.indicatorActive : styles.indicatorInactive,
              ]}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.xl,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  tabButton: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    alignItems: 'center',
  },
  tabLabel: {
    ...typography.body,
    fontSize: 14,
  },
  tabLabelActive: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  tabLabelInactive: {
    color: colors.textSecondary,
    fontWeight: '600',
  },
  indicator: {
    marginTop: spacing.sm,
    height: 3,
    width: '100%',
    borderRadius: 1.5,
  },
  indicatorActive: {
    backgroundColor: colors.accent,
  },
  indicatorInactive: {
    backgroundColor: 'transparent',
  },
  pressed: {
    opacity: 0.72,
  },
});
