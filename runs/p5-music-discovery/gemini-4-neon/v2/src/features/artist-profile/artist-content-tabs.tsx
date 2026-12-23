import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { triggerSelectionHaptic } from '@/hooks/use-haptic-feedback';
import { colors, layout, spacing } from '@/theme';

export interface ArtistContentTabsProps {
  tabs: string[];
  activeTab: string;
  onSelectTab: (tab: string) => void;
}

export function ArtistContentTabs({
  tabs,
  activeTab,
  onSelectTab,
}: ArtistContentTabsProps) {
  const handleSelect = (tab: string) => {
    triggerSelectionHaptic();
    onSelectTab(tab);
  };

  return (
    <View style={styles.wrapper}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {tabs.map((tab) => {
          const isActive = tab === activeTab;
          return (
            <Pressable
              key={tab}
              testID={`artist-tab-${tab.toLowerCase()}`}
              accessibilityRole="tab"
              accessibilityLabel={tab}
              accessibilityState={{ selected: isActive }}
              onPress={() => handleSelect(tab)}
              style={({ pressed }) => [
                styles.tabButton,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[styles.tabLabel, isActive && styles.tabLabelActive]}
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
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#252525',
  },
  content: {
    paddingHorizontal: spacing.lg,
    gap: 24,
  },
  tabButton: {
    minHeight: layout.minTouchTarget,
    justifyContent: 'flex-end',
    paddingBottom: 0,
  },
  pressed: {
    opacity: 0.72,
  },
  tabLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textMuted,
    paddingBottom: 10,
  },
  tabLabelActive: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  indicator: {
    height: 2.5,
    borderRadius: 1.5,
  },
  indicatorActive: {
    backgroundColor: colors.accent,
  },
  indicatorInactive: {
    backgroundColor: 'transparent',
  },
});
