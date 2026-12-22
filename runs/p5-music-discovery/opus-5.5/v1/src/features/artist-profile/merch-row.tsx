import { StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { MediaRow } from '@/components/music/media-row';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { radius } from '@/theme';
import type { ArtistMerchItem } from '@/types/music';

export interface MerchRowProps {
  item: ArtistMerchItem;
}

export function MerchRow({ item }: MerchRowProps) {
  return (
    <MediaRow
      testID={`merch-row-${item.id}`}
      leading={
        <Image
          source={IMAGE_ASSETS[item.imageKey]}
          contentFit="cover"
          accessible={false}
          style={styles.cover}
        />
      }
      title={item.title}
      subtitle={item.priceDisplay}
      accessibilityLabel={`${item.title}, ${item.priceDisplay}`}
    />
  );
}

const styles = StyleSheet.create({
  cover: {
    width: 48,
    height: 48,
    borderRadius: radius.xs,
  },
});
