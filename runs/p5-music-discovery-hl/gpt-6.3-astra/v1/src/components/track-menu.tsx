import { ActionSheetIOS, View } from 'react-native';
import { Button } from '@/components/button';
import { useLibraryMutation } from '@/components/library';
import { toggleSavedItem } from '@/lib/api/client';

type TrackMenuProps = {
  track: { id: string; title: string; isSaved: boolean };
  openArtist?: () => void;
};

export function TrackMenu({ track, openArtist }: TrackMenuProps) {
  const save = useLibraryMutation(toggleSavedItem);

  function showMenu() {
    const action = track.isSaved ? 'Remove from Library' : 'Save to Library';
    const options = ['Cancel', action];
    if (openArtist) {
      options.push('Go to Artist');
    }

    ActionSheetIOS.showActionSheetWithOptions(
      { title: track.title, options, cancelButtonIndex: 0 },
      (index) => {
        if (index === 1) {
          save.mutate(track.id);
        } else if (index === 2) {
          openArtist?.();
        }
      },
    );
  }

  return <MoreButton label={track.title} onPress={showMenu} />;
}

export function MoreButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Button
      accessibilityLabel={`More options for ${label}`}
      onPress={onPress}
      style={{ width: 44, height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}
    >
      {[0, 1, 2].map((dot) => (
        <View key={dot} style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: '#aaa' }} />
      ))}
    </Button>
  );
}
