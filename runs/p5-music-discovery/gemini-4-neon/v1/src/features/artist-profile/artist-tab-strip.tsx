import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { triggerSelectionHaptic } from '@/lib/haptics';
import { colors, spacing } from '@/theme';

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
  return (
    <View style={styles.wrapper}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {tabs.map((tab) => {
          const selected = tab === activeTab;
          return (
            <Pressable
              key={tab}
              testID={`artist-tab-${tab.toLowerCase()}`}
              accessibilityRole="tab"
              accessibilityLabel={tab}
              accessibilityState={{ selected }}
              onPress={() => {
                triggerSelectionHaptic();
                onSelectTab(tab);
              }}
              style={({ pressed }) => [
                styles.tabButton,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[styles.tabLabel, selected && styles.tabLabelActive]}
                numberOfLines={1}
              >
                {tab}
              </Text>
              <View
                style={[
                  styles.indicator,
                  selected && styles.indicatorActive,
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
    borderBottomColor: '#242226',
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    gap: 24,
  },
  tabButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingTop: 4,
    paddingBottom: 8,
  },
  tabLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabLabelActive: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  indicator: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: 'transparent',
  },
  indicatorActive: {
    backgroundColor: colors.accent,
  },
  pressed: {
    opacity: 0.72,
  },
});
