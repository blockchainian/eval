import { MediaRow } from '@/components/music/media-row';
import { SaveButton } from '@/components/music/save-button';
import { IconButton } from '@/components/ui/icon-button';
import { showActionMenu } from '@/lib/show-action-menu';
import { colors } from '@/theme';
import type { SearchResultItem } from '@/types/music';

export interface SearchResultRowProps {
  result: SearchResultItem;
  onOpenArtist: () => void;
  onToggleSaved: () => void;
}

export function SearchResultRow({
  result,
  onOpenArtist,
  onToggleSaved,
}: SearchResultRowProps) {
  function showResultMenu() {
    showActionMenu(result.title, [
      {
        label: result.isSaved ? 'Remove from Library' : 'Save to Library',
        onSelect: onToggleSaved,
      },
      { label: 'Go to Artist', onSelect: onOpenArtist },
    ]);
  }

  return (
    <MediaRow
      imageKey={result.imageKey}
      title={result.title}
      subtitle={result.subtitle}
      trailingActions={
        <>
          {result.hasOverflowMenu ? (
            <IconButton
              accessibilityLabel={`More options for ${result.title}`}
              hapticFeedback="selection"
              onPress={showResultMenu}
              symbolName="ellipsis"
              symbolSize={20}
              tintColor={colors.textSecondary}
            />
          ) : null}
          <SaveButton
            itemTitle={result.title}
            isSaved={result.isSaved}
            onToggleSaved={onToggleSaved}
          />
        </>
      }
    />
  );
}
