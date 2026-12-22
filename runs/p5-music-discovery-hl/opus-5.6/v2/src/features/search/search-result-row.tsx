import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { MediaRow } from '@/components/music/media-row';
import { SaveItemButton } from '@/components/music/save-item-button';
import { IconButton } from '@/components/ui/icon-button';
import { useSaveLibraryItem } from '@/hooks/use-save-library-item';
import { IMAGE_ASSETS } from '@/lib/assets/media';
import { colors, layout } from '@/theme';
import type { SearchResultItem } from '@/types/music';
import { getLibraryActionLabel } from '@/utils/get-library-action-label';
import { openArtistProfile } from '@/utils/open-artist-profile';
import { showActionMenu } from '@/utils/show-action-menu';

interface SearchResultRowProps {
  result: SearchResultItem;
}

export function SearchResultRow({ result }: SearchResultRowProps) {
  const saveLibraryItem = useSaveLibraryItem();

  const openResultMenu = () => {
    showActionMenu(result.title, [
      {
        label: getLibraryActionLabel(result.isSaved),
        onSelect: () => saveLibraryItem({ itemId: result.id, isSaved: !result.isSaved }),
      },
      { label: 'Go to Artist', onSelect: () => openArtistProfile(result.artistSlug) },
    ]);
  };

  const cover = (
    <Image
      accessible={false}
      source={IMAGE_ASSETS[result.imageKey]}
      style={styles.cover}
      contentFit="cover"
    />
  );

  return (
    <View style={styles.row}>
      <MediaRow artwork={cover} title={result.title} subtitle={result.subtitle}>
        {result.hasOverflowMenu && (
          <IconButton
            icon="more"
            iconSize={17}
            color={colors.textSecondary}
            accessibilityLabel={`More options for ${result.title}`}
            onPress={openResultMenu}
            style={styles.menuButton}
          />
        )}
        <SaveItemButton itemId={result.id} itemTitle={result.title} isSaved={result.isSaved} />
      </MediaRow>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingLeft: layout.screenPadding,
    paddingRight: 3,
  },
  cover: {
    width: layout.mediaSize,
    height: layout.mediaSize,
  },
  menuButton: {
    marginRight: -3,
  },
});
