import { StyleSheet, Text } from 'react-native';
import { TouchButton } from '@/components/ui/touch-button';
import { useFollowArtist } from '@/lib/api/catalog-state';
import { colors } from '@/theme';

export function FollowButton({ slug, isFollowing }: { slug: string; isFollowing: boolean }) {
  const follow = useFollowArtist(slug);
  const label = isFollowing ? 'Following' : 'Follow';

  return (
    <TouchButton
      accessibilityLabel={label}
      accessibilityState={{ selected: isFollowing, disabled: follow.isPending }}
      disabled={follow.isPending}
      onPress={() => follow.mutate(!isFollowing)}
      hitSlop={{ top: 6, bottom: 6 }}
      style={styles.button}
    >
      <Text style={styles.label}>{label}</Text>
    </TouchButton>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 33, paddingHorizontal: 15, paddingVertical: 6, alignItems: 'center',
    justifyContent: 'center', borderColor: '#848184', borderWidth: 1,
    borderRadius: 999, borderCurve: 'continuous',
  },
  label: { fontSize: 13, fontWeight: '700', color: colors.textPrimary },
});
