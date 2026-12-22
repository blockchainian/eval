import { useMutation, useQueryClient } from '@tanstack/react-query';
import { selectionAsync } from 'expo-haptics';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ActionSheetIOS, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { toggleArtistFollow, toggleSavedItem } from '@/lib/api/client';
import { colors, typography } from '@/theme';
import type { ArtistEventItem } from '@/types/music';

interface LibraryItem {
  id: string;
  title: string;
  isSaved: boolean;
  subtitle?: string;
}

function useLibraryChange<T>(change: () => Promise<T>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: change,
    onMutate: () => {
      void selectionAsync();
    },
    onSuccess: () => client.invalidateQueries({
      predicate: ({ queryKey }) => queryKey[0] === 'search' || queryKey[0] === 'artist',
    }),
    onError: () => Alert.alert('Could not update your library', 'Please try again.'),
  });
}

interface FollowProps {
  slug: string;
  following: boolean;
  compact?: boolean;
}

export function FollowButton({ slug, following, compact }: FollowProps) {
  const action = useLibraryChange(() => toggleArtistFollow(slug, !following));
  const label = following ? 'Following' : 'Follow';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: following, disabled: action.isPending }}
      disabled={action.isPending}
      hitSlop={6}
      onPress={() => action.mutate()}
      style={({ pressed }) => [
        styles.follow, compact && styles.compact, following && styles.following,
        pressed && styles.pressed,
      ]}
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

export function SaveButton({ item }: { item: LibraryItem }) {
  const action = useLibraryChange(() => toggleSavedItem(item.id, !item.isSaved));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.isSaved ? 'Remove' : 'Save'} ${item.title}`}
      accessibilityHint={item.subtitle}
      accessibilityState={{ selected: item.isSaved, disabled: action.isPending }}
      disabled={action.isPending}
      onPress={() => action.mutate()}
      style={({ pressed }) => [styles.icon, pressed && styles.pressed]}
    >
      <SymbolView
        name={item.isSaved ? 'checkmark.circle.fill' : 'plus.circle'}
        tintColor={item.isSaved ? colors.accent : colors.textSecondary}
        size={23}
      />
    </Pressable>
  );
}

export function MoreButton({ item, slug }: { item: LibraryItem; slug?: string }) {
  const action = useLibraryChange(() => toggleSavedItem(item.id, !item.isSaved));

  function openMenu() {
    const options = [item.isSaved ? 'Remove from Library' : 'Save to Library'];
    if (slug) {
      options.push('Go to Artist');
    }

    ActionSheetIOS.showActionSheetWithOptions({
      title: item.title, options: [...options, 'Cancel'], cancelButtonIndex: options.length,
    }, (index) => {
      if (index === 0) {
        action.mutate();
      } else if (index === 1 && slug) {
        router.push({ pathname: '/search/artist/[slug]', params: { slug } });
      }
    });
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`More options for ${item.title}`}
      accessibilityState={{ disabled: action.isPending }}
      disabled={action.isPending}
      onPress={openMenu}
      style={({ pressed }) => [styles.icon, pressed && styles.pressed]}
    >
      <SymbolView name="ellipsis" size={19} tintColor={colors.textSecondary} />
    </Pressable>
  );
}

export function EventRow({ event }: { event: ArtistEventItem }) {
  return (
    <View style={styles.row}>
      <View style={styles.date}>
        <Text style={styles.label}>{event.monthShort}</Text>
        <Text style={styles.day}>{event.dayOfMonth}</Text>
      </View>
      <View style={styles.details}>
        <Text style={styles.title}>{event.title}</Text>
        <Text style={styles.subtitle}>{event.subtitle}</Text>
      </View>
      <SaveButton item={event} />
    </View>
  );
}

const styles = StyleSheet.create({
  follow: {
    minHeight: 35, minWidth: 73, paddingHorizontal: 12, borderRadius: 18,
    borderCurve: 'continuous', borderColor: colors.textSecondary, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  compact: { minHeight: 32 },
  following: { borderColor: colors.accent },
  label: { ...typography.caption, color: colors.textPrimary, fontWeight: '700' },
  pressed: { opacity: 0.6 },
  icon: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, gap: 12 },
  date: {
    width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surfaceElevated, borderRadius: 4, borderCurve: 'continuous',
  },
  details: { flex: 1, gap: 3 },
  day: { ...typography.sectionTitle, color: colors.textPrimary },
  title: { ...typography.body, fontSize: 16, color: colors.textPrimary },
  subtitle: { ...typography.caption, color: colors.textSecondary },
});
