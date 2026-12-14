'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  reportEvent,
  restoreEventRegistration,
  sendHostMessage,
  toggleCommunitySubscription,
  updateReminderPreference,
} from '@/lib/api/client';

const mutation = z.discriminatedUnion('type', [
  z.object({ type: z.literal('subscribe'), subscribed: z.boolean() }),
  z.object({ type: z.literal('cancel') }),
  z.object({ type: z.literal('restore') }),
  z.object({
    type: z.literal('reminder'),
    channel: z.enum(['Email', 'SMS', 'None']),
  }),
  z.object({
    type: z.literal('invite'),
    email: z.string().trim().pipe(z.email('Enter a valid email address.')),
  }),
  z.object({
    type: z.literal('contact'),
    message: z.string().trim().min(1, 'Enter a message.'),
  }),
  z.object({
    type: z.literal('report'),
    reason: z.string().trim().min(1, 'Enter a reason.'),
  }),
]);

export async function mutateEvent(input: unknown): Promise<{ error?: string }> {
  const result = mutation.safeParse(input);
  if (!result.success) {
    return { error: result.error.issues[0].message };
  }

  const action = result.data;
  try {
    switch (action.type) {
      case 'subscribe':
        await toggleCommunitySubscription(undefined, action.subscribed);
        break;
      case 'cancel':
        await cancelEventRegistration();
        break;
      case 'restore':
        await restoreEventRegistration();
        break;
      case 'reminder':
        await updateReminderPreference(action.channel);
        break;
      case 'invite':
        await inviteFriendToEvent(action.email);
        break;
      case 'contact':
        await sendHostMessage(action.message);
        break;
      case 'report':
        await reportEvent(action.reason);
        break;
    }
  } catch {
    return { error: 'Could not save your changes. Please try again.' };
  }

  revalidatePath('/');
  return {};
}
