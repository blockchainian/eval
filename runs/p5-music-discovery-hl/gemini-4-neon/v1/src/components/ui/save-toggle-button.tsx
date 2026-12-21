import { StyleSheet, Text } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { PressableScale } from '@/components/ui/pressable-scale';
import { colors } from '@/theme';

interface SaveToggleButtonProps {
  isSaved: boolean;
  itemTitle: string;
  onPress: () => void;
  testID?: string;
}

export function SaveToggleButton({
  isSaved,
  itemTitle,
  onPress,
  testID,
}: SaveToggleButtonProps) {
  return (
    <PressableScale
      testID={testID}
      onPress={onPress}
      haptic="selection"
      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      accessibilityRole="button"
      accessibilityLabel={
        isSaved
          ? `Remove ${itemTitle} from library`
          : `Save ${itemTitle} to library`
      }
      accessibilityState={{ selected: isSaved }}
      style={styles.button}
    >
      <SymbolView
        name={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        tintColor={isSaved ? colors.accent : colors.textSecondary}
        size={22}
        weight="medium"
        fallback={
          <Text
            style={[
              styles.fallback,
              { color: isSaved ? colors.accent : colors.textSecondary },
            ]}
          >
            {isSaved ? '✓' : '⊕'}
          </Text>
        }
      />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallback: {
    fontSize: 18,
    fontWeight: '600',
  },
});
