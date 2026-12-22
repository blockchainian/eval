import { Alert, StyleSheet, Text, View } from 'react-native';
import { IconButton } from '@/components/ui/icon-button';
import { colors, layout, spacing, typography } from '@/theme';
import type { ViewerProfile } from '@/types/music';

export interface SearchHomeTopBarProps {
  viewer: ViewerProfile | undefined;
}

export function SearchHomeTopBar({ viewer }: SearchHomeTopBarProps) {
  function showCameraNotice() {
    Alert.alert('Scan a code', 'Point your camera at a music code to open it.');
  }

  return (
    <View style={styles.topBar}>
      {viewer ? (
        <View
          accessible
          accessibilityLabel={viewer.displayName}
          style={[styles.avatar, { backgroundColor: viewer.avatarBgColor }]}
        >
          <Text maxFontSizeMultiplier={1.3} style={styles.avatarInitial}>
            {viewer.initial}
          </Text>
        </View>
      ) : null}

      <Text accessibilityRole="header" style={styles.heading}>
        Search
      </Text>

      <IconButton
        accessibilityLabel="Open camera"
        hapticFeedback="selection"
        onPress={showCameraNotice}
        symbolName="camera"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: layout.screenGutter,
    // The camera glyph is inset 10 pt inside its 44 pt touch target.
    paddingRight: layout.screenGutter - 10,
  },
  avatar: {
    width: 33,
    height: 33,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16.5,
  },
  avatarInitial: {
    color: colors.textOnLight,
    fontSize: 16,
    fontWeight: '700',
  },
  heading: {
    ...typography.screenTitle,
    flex: 1,
    color: colors.textPrimary,
  },
});
