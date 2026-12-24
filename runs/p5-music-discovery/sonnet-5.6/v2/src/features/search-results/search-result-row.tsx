import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { HapticPressable } from '@/components/ui/haptic-pressable';
import { SaveButton } from '@/components/ui/save-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors } from '@/theme';
import type { SearchResultItem } from '@/types/music';

interface SearchResultRowProps {
  result: SearchResultItem;
  onOpenMenu: () => void;
  onToggleSave: () => void;
}

export function SearchResultRow({ result, onOpenMenu, onToggleSave }: SearchResultRowProps) {
  return (
    <View style={styles.row}>
      <Image source={IMAGE_ASSETS[result.imageKey]} style={styles.cover} contentFit="cover" />

      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {result.title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {result.subtitle}
        </Text>
      </View>

      <View style={styles.actions}>
        {result.hasOverflowMenu ? (
          <HapticPressable
            haptic
            accessibilityLabel={`More options for ${result.title}`}
            onPress={onOpenMenu}
            style={styles.menuButton}
          >
            <SymbolView name="ellipsis" tintColor={colors.textSecondary} size={20} />
          </HapticPressable>
        ) : null}
        <SaveButton itemTitle={result.title} isSaved={result.isSaved} onPress={onToggleSave} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 16,
    paddingRight: 8,
  },
  cover: {
    width: 48,
    height: 48,
    borderRadius: 3,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '500',
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
