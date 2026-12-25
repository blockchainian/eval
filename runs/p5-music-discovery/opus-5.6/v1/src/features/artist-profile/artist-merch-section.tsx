import { StyleSheet, View } from 'react-native';
import { StatusMessage } from '@/components/ui/status-message';
import { ArtworkRow } from '@/features/artist-profile/artwork-row';
import { spacing } from '@/theme';
import type { ArtistMerchItem } from '@/types/music';

export interface ArtistMerchSectionProps {
  merch: ArtistMerchItem[];
}

export function ArtistMerchSection({ merch }: ArtistMerchSectionProps) {
  if (merch.length === 0) {
    return <StatusMessage title="No merch yet" />;
  }

  return (
    <View style={styles.list}>
      {merch.map((merchItem) => (
        <ArtworkRow
          key={merchItem.id}
          title={merchItem.title}
          detail={merchItem.priceDisplay}
          imageKey={merchItem.imageKey}
          artworkStyle={styles.merchCover}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.lg,
    paddingTop: spacing.lg,
  },
  merchCover: {
    width: 80,
    height: 80,
  },
});
