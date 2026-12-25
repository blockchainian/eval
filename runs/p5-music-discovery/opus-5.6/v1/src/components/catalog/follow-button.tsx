import { PillButton } from '@/components/ui/pill-button';
import { useFollowArtist } from '@/hooks/use-catalog-mutations';

export interface FollowButtonProps {
  artistSlug: string;
  artistName: string;
  isFollowing: boolean;
}

export function FollowButton({ artistSlug, artistName, isFollowing }: FollowButtonProps) {
  const followArtist = useFollowArtist();

  return (
    <PillButton
      testID={`follow-${artistSlug}`}
      label={isFollowing ? 'Following' : 'Follow'}
      variant="outline"
      selected={isFollowing}
      accessibilityLabel={isFollowing ? `Unfollow ${artistName}` : `Follow ${artistName}`}
      onPress={() => followArtist.mutate({ slug: artistSlug, isFollowing: !isFollowing })}
    />
  );
}
