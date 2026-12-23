import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { IconButton, MusicButton, MusicIcon } from '@/components/ui/music-controls';
import { toggleArtistFollow, toggleSavedItem } from '@/lib/api/client';
import { colors } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

export function useCatalogToggle(kind: 'follow' | 'saved', id: string) {
  const queryClient = useQueryClient();
  const mutationKey = [kind, id];
  const pending = useIsMutating({ mutationKey, exact: true }) > 0;
  const { mutate } = useMutation({
    mutationKey,
    mutationFn: async (enabled: boolean) => {
      if (kind === 'follow') {
        await toggleArtistFollow(id, enabled);
      } else {
        await toggleSavedItem(id, enabled);
      }
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['search'] }),
        queryClient.invalidateQueries({ queryKey: ['artist'] }),
      ]);
    },
    onError: () => Alert.alert('Couldn’t update your library', 'Please try again.'),
  });

  function toggle(next: boolean) {
    if (!queryClient.isMutating({ mutationKey, exact: true })) {
      mutate(next);
    }
  }

  return { pending, toggle };
}

export function FollowButton({ slug, following }: { slug: string; following: boolean }) {
  const { pending, toggle } = useCatalogToggle('follow', slug);
  return (
    <MusicButton
      disabled={pending}
      accessibilityState={{ selected: following, disabled: pending }}
      onPress={() => toggle(!following)}
      style={styles.follow}
    >
      <Text style={styles.followLabel}>{following ? 'Following' : 'Follow'}</Text>
    </MusicButton>
  );
}

export function SaveButton({ title, saved, pending, onPress }: {
  title: string;
  saved: boolean;
  pending: boolean;
  onPress: () => void;
}) {
  return (
    <IconButton
      icon={saved ? 'checkmark.circle.fill' : 'plus.circle'}
      label={saved ? `Remove ${title} from Library` : `Save ${title} to Library`}
      color={saved ? colors.accent : colors.textSecondary}
      size={19}
      disabled={pending}
      accessibilityState={{ selected: saved, disabled: pending }}
      onPress={onPress}
    />
  );
}

export function EventRow({ event }: { event: ArtistEventItem }) {
  const { pending, toggle } = useCatalogToggle('saved', event.id);
  return (
    <View style={styles.event}>
      <View style={styles.date}>
        <Text style={styles.month}>{event.monthShort}</Text>
        <Text style={styles.day}>{event.dayOfMonth}</Text>
      </View>
      <View style={styles.eventCopy}>
        <Text style={styles.eventTitle}>{event.title}</Text>
        <Text style={styles.eventSubtitle}>{event.subtitle}</Text>
      </View>
      <SaveButton title={event.venue} saved={event.isSaved} pending={pending} onPress={() => toggle(!event.isSaved)} />
    </View>
  );
}

export function VerifiedBadge() {
  return (
    <View accessible accessibilityLabel="Verified artist">
      <MusicIcon name="checkmark.seal.fill" color={colors.verifiedBlue} size={13} />
    </View>
  );
}

const styles = StyleSheet.create({
  follow: {
    borderWidth: 1, borderColor: '#858185', borderRadius: 20, borderCurve: 'continuous',
    paddingHorizontal: 15, paddingVertical: 7, minHeight: 34, justifyContent: 'center',
  },
  followLabel: { color: colors.textPrimary, fontWeight: '700', fontSize: 13 },
  event: { flexDirection: 'row', alignItems: 'center', minHeight: 64, gap: 12 },
  date: {
    width: 48, minHeight: 48, justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#221f22', borderRadius: 8, borderCurve: 'continuous',
  },
  month: { color: colors.textPrimary, fontSize: 11, fontWeight: '700' },
  day: { color: colors.textPrimary, fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  eventCopy: { flex: 1, gap: 3 },
  eventTitle: { color: colors.textPrimary, fontSize: 16 },
  eventSubtitle: { color: colors.textSecondary, fontSize: 13 },
});
