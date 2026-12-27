import { PillButton } from '@/components/ui/pill-button';
import { useFollowMutation } from '@/hooks/use-catalog-mutations';

export interface FollowButtonProps {
  artist: { slug: string; name: string; isFollowing: boolean };
}

export function FollowButton({ artist }: FollowButtonProps) {
  const { mutate: updateFollow } = useFollowMutation();
  const { slug, name, isFollowing } = artist;

  return (
    <PillButton
      label={isFollowing ? 'Following' : 'Follow'}
      variant="outlined"
      selected={isFollowing}
      accessibilityLabel={isFollowing ? `Unfollow ${name}` : `Follow ${name}`}
      onPress={() => updateFollow({ slug, isFollowing: !isFollowing })}
    />
  );
}
