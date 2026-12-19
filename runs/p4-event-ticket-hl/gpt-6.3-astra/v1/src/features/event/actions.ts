'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { DEFAULT_EVENT_SLUG } from '@/config/env';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  reportEvent,
  restoreEventRegistration,
  sendHostMessage,
  toggleCommunitySubscription,
  updateReminderPreference,
} from '@/lib/api/client';

const mutationSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('subscribe'), value: z.boolean() }),
  z.object({ kind: z.literal('reminder'), value: z.enum(['Email', 'SMS', 'None']) }),
  z.object({ kind: z.literal('invite'), value: z.string().trim().pipe(z.email()) }),
  z.object({ kind: z.enum(['contact', 'report']), value: z.string().trim().min(1) }),
  z.object({ kind: z.enum(['cancel', 'restore']) }),
]);

export type EventMutation = z.input<typeof mutationSchema>;

export async function mutateEvent(input: EventMutation): Promise<boolean> {
  const result = mutationSchema.safeParse(input);
  if (!result.success) {
    return false;
  }

  const mutation = result.data;
  try {
    switch (mutation.kind) {
      case 'subscribe':
        await toggleCommunitySubscription(DEFAULT_EVENT_SLUG, mutation.value);
        break;
      case 'reminder':
        await updateReminderPreference(mutation.value);
        break;
      case 'invite':
        await inviteFriendToEvent(mutation.value);
        break;
      case 'contact':
        await sendHostMessage(mutation.value);
        break;
      case 'report':
        await reportEvent(mutation.value);
        break;
      case 'cancel':
        await cancelEventRegistration();
        break;
      case 'restore':
        await restoreEventRegistration();
        break;
    }
  } catch {
    return false;
  }

  revalidatePath('/');
  return true;
}
