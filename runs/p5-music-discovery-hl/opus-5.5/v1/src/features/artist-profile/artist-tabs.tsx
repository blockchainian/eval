import { StyleSheet, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors, layout, spacing } from '@/theme';

export interface ArtistTabsProps {
  tabs: string[];
  activeTab: string;
  onSelect: (tab: string) => void;
}

const INDICATOR_TRANSITION_MS = 180;

export function ArtistTabs({ tabs, activeTab, onSelect }: ArtistTabsProps) {
  const reducedMotion = useReducedMotion();

  return (
    <View style={styles.row} accessibilityRole="tablist">
      {tabs.map((tab) => {
        const selected = tab === activeTab;
        return (
          <HapticPressable
            key={tab}
            testID={`artist-tab-${tab.toLowerCase()}`}
            accessibilityRole="tab"
            accessibilityLabel={tab}
            accessibilityState={{ selected }}
            onPress={() => onSelect(tab)}
            style={styles.tab}
          >
            <Text style={[styles.label, selected && styles.activeLabel]}>{tab}</Text>
            <Animated.View
              style={[
                styles.indicator,
                {
                  opacity: selected ? 1 : 0,
                  transform: [{ scaleX: selected ? 1 : 0.4 }],
                  transitionProperty: ['opacity', 'transform'],
                  transitionDuration: reducedMotion ? 0 : INDICATOR_TRANSITION_MS,
                },
              ]}
            />
          </HapticPressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    paddingHorizontal: layout.screenPadding,
    gap: spacing.xxl,
    marginTop: spacing.xxs,
  },
  tab: {
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
    paddingTop: spacing.xs,
  },
  label: {
    fontSize: 16,
    fontWeight: '400',
    color: colors.textSecondary,
  },
  activeLabel: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  indicator: {
    height: 3,
    marginTop: spacing.xs + 1,
    borderRadius: 1.5,
    backgroundColor: colors.accent,
  },
});
