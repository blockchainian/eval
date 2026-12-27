import { PillButton } from '@/components/ui/pill-button';
import { useArtistFollow } from '@/hooks/use-artist-follow';

export interface FollowButtonProps {
  artistSlug: string;
  artistName: string;
  isFollowing: boolean;
}

export function FollowButton({
  artistSlug,
  artistName,
  isFollowing,
}: FollowButtonProps) {
  const { setArtistFollowing } = useArtistFollow(artistSlug);

  return (
    <PillButton
      testID="follow-button"
      variant="outlined"
      label={isFollowing ? 'Following' : 'Follow'}
      accessibilityLabel={
        isFollowing ? `Following ${artistName}` : `Follow ${artistName}`
      }
      isSelected={isFollowing}
      onPress={() => setArtistFollowing(!isFollowing)}
    />
  );
}
