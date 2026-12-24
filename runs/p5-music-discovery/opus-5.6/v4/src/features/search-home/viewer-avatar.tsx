import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@/theme';
import type { ViewerProfile } from '@/types/music';

const AVATAR_SIZE = 33;

export interface ViewerAvatarProps {
  viewer: ViewerProfile;
}

export function ViewerAvatar({ viewer }: ViewerAvatarProps) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={viewer.displayName}
      style={[styles.avatar, { backgroundColor: viewer.avatarBgColor }]}
    >
      <Text maxFontSizeMultiplier={1.2} style={styles.initial}>
        {viewer.initial}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.onAccent,
  },
});
