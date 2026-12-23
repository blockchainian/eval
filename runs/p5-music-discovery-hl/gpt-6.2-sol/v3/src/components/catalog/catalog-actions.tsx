import { ActionSheetIOS } from 'react-native';
import { IconButton } from '@/components/ui/icon-button';
import { useSaveCatalogItem } from '@/lib/api/catalog-state';
import { colors } from '@/theme';

export function showCatalogActions(title: string, actions: { label: string; run: () => void }[]) {
  ActionSheetIOS.showActionSheetWithOptions(
    { title, options: ['Cancel', ...actions.map(({ label }) => label)], cancelButtonIndex: 0, userInterfaceStyle: 'dark' },
    (index) => actions[index - 1]?.run(),
  );
}

interface CatalogActionsProps {
  id: string;
  title: string;
  isSaved: boolean;
  showSave?: boolean;
  showMenu?: boolean;
  openArtist?: () => void;
}

export function CatalogActions({
  id, title, isSaved, showSave, showMenu, openArtist,
}: CatalogActionsProps) {
  const save = useSaveCatalogItem(id);
  const saveLabel = isSaved ? 'Remove from Library' : 'Save to Library';
  const toggleSave = () => save.mutate(!isSaved);

  function openMenu() {
    const actions = [{ label: saveLabel, run: toggleSave }];
    if (openArtist) {
      actions.push({ label: 'Go to Artist', run: openArtist });
    }
    showCatalogActions(title, actions);
  }

  return (
    <>
      {showMenu && (
        <IconButton
          name="ellipsis" label={`More options for ${title}`} color={colors.textSecondary}
          size={19} onPress={openMenu} disabled={save.isPending}
        />
      )}
      {showSave && (
        <IconButton
          name={isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
          label={`${saveLabel}, ${title}`}
          state={{ selected: isSaved }}
          color={isSaved ? colors.accent : colors.textSecondary}
          size={18}
          onPress={toggleSave}
          disabled={save.isPending}
          style={{ marginRight: -12 }}
        />
      )}
    </>
  );
}
