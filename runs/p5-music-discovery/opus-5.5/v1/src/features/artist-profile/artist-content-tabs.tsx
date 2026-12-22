import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, MIN_TOUCH_TARGET, spacing } from '@/theme';

export interface ArtistContentTabsProps {
  tabs: string[];
  activeTab: string;
  onSelect: (tab: string) => void;
}

/** Horizontal tab strip; the active tab is bold white with a green underline. */
export function ArtistContentTabs({ tabs, activeTab, onSelect }: ArtistContentTabsProps) {
  return (
    <View style={styles.strip}>
      {tabs.map((tab) => {
        const active = tab === activeTab;

        return (
          <Pressable
            key={tab}
            accessibilityRole="button"
            accessibilityLabel={tab}
            accessibilityHint={`Shows ${tab}`}
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(tab)}
            style={styles.tab}
          >
            <Text style={[styles.label, active && styles.activeLabel]}>{tab}</Text>
            <View style={[styles.underline, active && styles.activeUnderline]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    gap: spacing.xxl,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  tab: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  label: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  activeLabel: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  underline: {
    height: 3,
    borderRadius: 1.5,
    backgroundColor: 'transparent',
  },
  activeUnderline: {
    backgroundColor: colors.accent,
  },
});
