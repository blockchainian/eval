import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { colors } from '@/theme';

interface ArtistTabStripProps {
  tabs: string[];
  activeTab: string;
  onSelectTab: (tab: string) => void;
}

export function ArtistTabStrip({ tabs, activeTab, onSelectTab }: ArtistTabStripProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      contentContainerStyle={styles.strip}
    >
      {tabs.map((tab) => {
        const isActive = tab === activeTab;

        return (
          <HapticPressable
            key={tab}
            accessibilityRole="tab"
            accessibilityLabel={tab}
            accessibilityState={{ selected: isActive }}
            onPress={() => onSelectTab(tab)}
            style={styles.tab}
          >
            <Text style={[styles.label, isActive && styles.activeLabel]}>{tab}</Text>
            <View style={[styles.underline, isActive && styles.activeUnderline]} />
          </HapticPressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: {
    paddingHorizontal: 16,
    gap: 24,
  },
  tab: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  label: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  activeLabel: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  underline: {
    alignSelf: 'stretch',
    height: 2.5,
  },
  activeUnderline: {
    backgroundColor: colors.accent,
  },
});
