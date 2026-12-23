import { Alert, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { PressableFeedback } from '@/components/ui/pressable-feedback';
import { colors, spacing, typography } from '@/theme';
import type { ViewerProfile } from '@/types/music';

interface SearchHomeTopBarProps {
  /** Undefined until the discover feed has loaded. */
  viewer: ViewerProfile | undefined;
}

function showCameraAlert() {
  Alert.alert('Camera', 'Scan a code to find music and podcasts.');
}

export function SearchHomeTopBar({ viewer }: SearchHomeTopBarProps) {
  return (
    <View style={styles.topBar}>
      {viewer ? (
        <View
          accessible
          accessibilityLabel={viewer.displayName}
          accessibilityRole="image"
          style={[styles.avatar, { backgroundColor: viewer.avatarBgColor }]}
        >
          <Text maxFontSizeMultiplier={1.4} style={styles.avatarInitial}>
            {viewer.initial}
          </Text>
        </View>
      ) : null}

      <Text accessibilityRole="header" style={styles.title}>
        Search
      </Text>

      <PressableFeedback
        accessibilityLabel="Open camera"
        haptic="selection"
        hitSlop={12}
        onPress={showCameraAlert}
      >
        <SymbolView
          name="camera"
          resizeMode="scaleAspectFit"
          style={styles.cameraIcon}
          tintColor={colors.textPrimary}
        />
      </PressableFeedback>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 33,
    height: 33,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16.5,
    borderCurve: 'continuous',
  },
  avatarInitial: {
    color: '#000000',
    fontSize: 16,
    fontWeight: '700',
  },
  title: {
    ...typography.screenTitle,
    flex: 1,
    color: colors.textPrimary,
  },
  cameraIcon: {
    width: 24,
    height: 20,
  },
});
