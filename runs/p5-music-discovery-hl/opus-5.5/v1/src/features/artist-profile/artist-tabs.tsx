import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutRectangle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  withTiming,
} from 'react-native-reanimated';
import { Tappable } from '@/components/ui/tappable';
import { colors, spacing, typography } from '@/theme';

export interface ArtistTabsProps {
  tabs: string[];
  activeTab: string;
  onSelect: (tab: string) => void;
}

const INDICATOR_DURATION_MS = 200;

export function ArtistTabs({ tabs, activeTab, onSelect }: ArtistTabsProps) {
  const [layouts, setLayouts] = useState<Record<string, LayoutRectangle>>({});
  const reduceMotion = useReducedMotion();
  const activeLayout = layouts[activeTab];

  const indicatorStyle = useAnimatedStyle(() => {
    const duration = reduceMotion ? 0 : INDICATOR_DURATION_MS;
    return {
      opacity: activeLayout ? 1 : 0,
      width: withTiming(activeLayout?.width ?? 0, { duration }),
      transform: [{ translateX: withTiming(activeLayout?.x ?? 0, { duration }) }],
    };
  });

  return (
    <View style={styles.container} accessibilityRole="tablist">
      <View style={styles.row}>
        {tabs.map((tab) => {
          const selected = tab === activeTab;
          return (
            <Tappable
              key={tab}
              testID={`artist-tab-${tab}`}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              hitSlop={{ top: 6, bottom: 6, left: 8, right: 8 }}
              onPress={() => onSelect(tab)}
              onLayout={(event) => {
                const layout = event.nativeEvent.layout;
                setLayouts((current) => ({ ...current, [tab]: layout }));
              }}
              style={styles.tab}
            >
              <Text style={[styles.label, selected && styles.activeLabel]}>
                {tab}
              </Text>
            </Tappable>
          );
        })}
      </View>
      <Animated.View style={[styles.indicator, indicatorStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.lg,
    marginTop: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.xxl,
  },
  tab: {
    minHeight: 36,
    justifyContent: 'center',
  },
  label: {
    fontSize: 17,
    fontWeight: '400',
    color: colors.textSecondary,
  },
  activeLabel: {
    ...typography.rowTitle,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  indicator: {
    position: 'absolute',
    left: spacing.lg,
    bottom: 0,
    height: 3,
    backgroundColor: colors.accent,
  },
});
