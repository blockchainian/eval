import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/ui/icon';
import { colors, spacing, typography } from '@/theme';

export interface TrackPlayCountProps {
  playCountDisplay: string;
  hasVideo: boolean;
}

export function TrackPlayCount({ playCountDisplay, hasVideo }: TrackPlayCountProps) {
  return (
    <View style={styles.row}>
      {hasVideo ? <Icon name="video" size={12} color={colors.textSecondary} /> : null}
      <Text numberOfLines={1} style={styles.playCount}>
        {hasVideo ? `Video • ${playCountDisplay}` : playCountDisplay}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  playCount: {
    ...typography.caption,
    flexShrink: 1,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
