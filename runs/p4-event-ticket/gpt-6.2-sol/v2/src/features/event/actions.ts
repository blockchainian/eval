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

const mutation = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('subscribe'), subscribed: z.boolean() }),
  z.object({ kind: z.literal('cancel') }),
  z.object({ kind: z.literal('restore') }),
  z.object({ kind: z.literal('reminder'), channel: z.enum(['Email', 'SMS', 'None']) }),
  z.object({ kind: z.literal('invite'), email: z.string().trim().pipe(z.email('Enter a valid email address.')) }),
  z.object({ kind: z.literal('contact'), message: z.string().trim().min(1, 'Enter a message.') }),
  z.object({ kind: z.literal('report'), reason: z.string().trim().min(1, 'Enter a reason.') }),
]);

export async function updateEvent(input: unknown): Promise<{ error: string } | { error?: never }> {
  const parsed = mutation.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Check the information and try again.' };
  }

  const value = parsed.data;
  try {
    switch (value.kind) {
      case 'subscribe':
        await toggleCommunitySubscription(undefined, value.subscribed);
        break;
      case 'cancel':
        await cancelEventRegistration();
        break;
      case 'restore':
        await restoreEventRegistration();
        break;
      case 'reminder':
        await updateReminderPreference(value.channel);
        break;
      case 'invite':
        await inviteFriendToEvent(value.email);
        break;
      case 'contact':
        await sendHostMessage(value.message);
        break;
      case 'report':
        await reportEvent(value.reason);
        break;
    }
  } catch (error) {
    return {
      error: error instanceof ApiRequestError && error.status < 500
        ? error.message
        : 'Something went wrong. Please try again.',
    };
  }

  revalidatePath('/');
  return {};
}
