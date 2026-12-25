import {
  ActionSheetIOS,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { SaveToggleButton } from '@/components/ui/save-toggle-button';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerLightHaptic } from '@/lib/haptics';
import { colors, radius, spacing } from '@/theme';
import type { SearchResultItem } from '@/types/music';

interface SearchResultRowProps {
  item: SearchResultItem;
  onPressItem: (artistSlug: string) => void;
  onToggleSave: (itemId: string) => void;
  isSavePending: boolean;
}

export function SearchResultRow({
  item,
  onPressItem,
  onToggleSave,
  isSavePending,
}: SearchResultRowProps) {
  function handleOverflowPress() {
    triggerLightHaptic();
    const saveOptionLabel = item.isSaved
      ? 'Remove from Library'
      : 'Save to Library';

    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: item.title,
          options: [saveOptionLabel, 'Go to Artist', 'Cancel'],
          cancelButtonIndex: 2,
          userInterfaceStyle: 'dark',
        },
        (selectedIndex) => {
          if (selectedIndex === 0) {
            onToggleSave(item.id);
          } else if (selectedIndex === 1) {
            onPressItem(item.artistSlug);
          }
        },
      );
      return;
    }

    Alert.alert(item.title, undefined, [
      {
        text: saveOptionLabel,
        onPress: () => onToggleSave(item.id),
      },
      {
        text: 'Go to Artist',
        onPress: () => onPressItem(item.artistSlug),
      },
      {
        text: 'Cancel',
        style: 'cancel',
      },
    ]);
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${item.subtitle}`}
      onPress={() => onPressItem(item.artistSlug)}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <Image
        source={IMAGE_ASSETS[item.imageKey]}
        style={[
          styles.artwork,
          item.type === 'profile' ? styles.artworkCircular : styles.artworkSquare,
        ]}
        contentFit="cover"
      />

      <View style={styles.meta}>
        <Text style={styles.title} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {item.subtitle}
        </Text>
      </View>

      <View style={styles.controls}>
        {item.hasOverflowMenu ? (
          <Pressable
            testID={`result-overflow-button-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={`More options for ${item.title}`}
            onPress={handleOverflowPress}
            style={({ pressed }) => [
              styles.overflowButton,
              pressed && styles.overflowButtonPressed,
            ]}
          >
            <SymbolView
              name="ellipsis"
              tintColor={colors.textSecondary}
              size={18}
            />
          </Pressable>
        ) : null}

        <SaveToggleButton
          testID={`result-save-button-${item.id}`}
          isSaved={item.isSaved}
          itemTitle={item.title}
          disabled={isSavePending}
          onPress={() => onToggleSave(item.id)}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.lg,
    paddingRight: 6,
    paddingVertical: spacing.sm,
  },
  rowPressed: {
    opacity: 0.75,
  },
  artwork: {
    width: 48,
    height: 48,
  },
  artworkSquare: {
    borderRadius: radius.xs,
  },
  artworkCircular: {
    borderRadius: 24,
  },
  meta: {
    flex: 1,
    marginLeft: spacing.md,
    marginRight: spacing.xs,
  },
  title: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  overflowButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overflowButtonPressed: {
    opacity: 0.65,
  },
});
