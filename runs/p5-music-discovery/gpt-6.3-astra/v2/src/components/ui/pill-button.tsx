import { StyleSheet, Text } from 'react-native';
import { MusicButton } from '@/components/ui/music-button';
import { colors } from '@/theme';

interface PillButtonProps {
  label: string;
  selected: boolean;
  onPress: () => void;
}

export function PillButton({ label, selected, onPress }: PillButtonProps) {
  return (
    <MusicButton
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      hitSlop={6}
      style={[styles.pill, selected && styles.selected]}
      onPress={onPress}
    >
      <Text style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
    </MusicButton>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 20,
    borderCurve: 'continuous',
    backgroundColor: '#403E41',
  },
  selected: { backgroundColor: colors.accent },
  label: { color: 'white', fontSize: 13.5 },
  selectedLabel: { color: colors.background },
});
