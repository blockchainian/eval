import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { PressableScale } from '@/components/ui/pressable-scale';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { triggerSelectionHaptic } from '@/lib/haptics';
import { colors, radius } from '@/theme';
import type { DiscoverCard } from '@/types/music';

export interface DiscoverVerticalCardProps {
  card: DiscoverCard;
  onPress: (card: DiscoverCard) => void;
}

export function DiscoverVerticalCard({
  card,
  onPress,
}: DiscoverVerticalCardProps) {
  return (
    <PressableScale
      testID={`discover-card-${card.id}`}
      accessibilityRole="button"
      accessibilityLabel={`Discover ${card.title}`}
      containerStyle={styles.pressable}
      style={styles.card}
      onPress={() => {
        triggerSelectionHaptic();
        onPress(card);
      }}
    >
      <Image
        source={IMAGE_ASSETS[card.imageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={150}
      />
      <LinearGradient
        colors={['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.25)', 'rgba(0, 0, 0, 0.82)']}
        locations={[0.4, 0.7, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={styles.footer} pointerEvents="none">
        <Text style={styles.title} numberOfLines={2}>
          {card.title}
        </Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  pressable: {
    flex: 1,
  },
  card: {
    width: '100%',
    height: 191,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: colors.surface,
    justifyContent: 'flex-end',
  },
  footer: {
    paddingHorizontal: 10,
    paddingBottom: 10,
  },
  title: {
    fontSize: 14,
    lineHeight: 17,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: -0.1,
  },
});
