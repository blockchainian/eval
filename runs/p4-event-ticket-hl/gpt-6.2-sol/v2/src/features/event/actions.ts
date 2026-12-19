'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  ApiRequestError,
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
  z.object({ kind: z.literal('cancel') }),
  z.object({ kind: z.literal('restore') }),
  z.object({ kind: z.literal('reminder'), value: z.enum(['Email', 'SMS', 'None']) }),
  z.object({ kind: z.literal('invite'), value: z.string().trim().email('Please provide a valid email address.') }),
  z.object({ kind: z.literal('contact'), value: z.string().trim().min(1, 'Message cannot be empty.') }),
  z.object({ kind: z.literal('report'), value: z.string().trim().min(1, 'Reason cannot be empty.') }),
]);

export async function updateEvent(input: z.input<typeof mutationSchema>) {
  const parsed = mutationSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const mutation = parsed.data;
  try {
    switch (mutation.kind) {
      case 'subscribe':
        await toggleCommunitySubscription(undefined, mutation.value);
        break;
      case 'cancel':
        await cancelEventRegistration();
        break;
      case 'restore':
        await restoreEventRegistration();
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
    }
  } catch (error) {
    if (error instanceof ApiRequestError && error.status < 500) {
      return { error: error.message };
    }
    return { error: 'Could not save your changes. Please try again.' };
  }

  revalidatePath('/');
  return { error: null };
}
