import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { MediaRow } from '@/components/music/media-row';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { layout, radius } from '@/theme';
import type { ArtistMerchItem } from '@/types/music';

interface MerchRowProps {
  merchItem: ArtistMerchItem;
}

export function MerchRow({ merchItem }: MerchRowProps) {
  const productImage = (
    <Image
      accessible={false}
      source={IMAGE_ASSETS[merchItem.imageKey]}
      style={styles.productImage}
      contentFit="cover"
    />
  );

  return (
    <View accessible style={styles.row}>
      <MediaRow
        artwork={productImage}
        title={merchItem.title}
        subtitle={merchItem.priceDisplay}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: layout.screenPadding,
  },
  productImage: {
    width: 64,
    height: 64,
    borderRadius: radius.xs,
  },
});
