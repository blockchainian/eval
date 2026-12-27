import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toggleSavedItem } from '@/lib/api/client';

/** Sets saved state and refreshes every screen that shows it. */
export function useSaveItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ itemId, saved }: { itemId: string; saved: boolean }) =>
      toggleSavedItem(itemId, saved),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['search'] }),
        queryClient.invalidateQueries({ queryKey: ['artist'] }),
      ]),
  });
}
