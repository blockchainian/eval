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
  z.object({ kind: z.literal('restore') }),
  z.object({ kind: z.literal('cancel') }),
  z.object({ kind: z.literal('reminder'), channel: z.enum(['Email', 'SMS', 'None']) }),
  z.object({
    kind: z.literal('invite'),
    value: z.string().trim().pipe(z.email('Please provide a valid email address.')),
  }),
  z.object({ kind: z.literal('contact'), value: z.string().trim().min(1, 'Message cannot be empty.') }),
  z.object({ kind: z.literal('report'), value: z.string().trim().min(1, 'Reason cannot be empty.') }),
]);

type Mutation = z.infer<typeof mutation>;

function applyMutation(input: Mutation) {
  switch (input.kind) {
    case 'subscribe':
      return toggleCommunitySubscription(undefined, input.subscribed);
    case 'restore':
      return restoreEventRegistration();
    case 'cancel':
      return cancelEventRegistration();
    case 'reminder':
      return updateReminderPreference(input.channel);
    case 'invite':
      return inviteFriendToEvent(input.value);
    case 'contact':
      return sendHostMessage(input.value);
    case 'report':
      return reportEvent(input.value);
  }
}

export async function updateEvent(input: Mutation): Promise<string | null> {
  const result = mutation.safeParse(input);
  if (!result.success) {
    return result.error.issues[0].message;
  }

  try {
    await applyMutation(result.data);
  } catch (error) {
    return error instanceof ApiRequestError ? error.message : 'Could not save. Please try again.';
  }

  revalidatePath('/');
  return null;
}
