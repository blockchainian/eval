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

const eventChange = z.discriminatedUnion('type', [
  z.object({ type: z.literal('subscribe'), subscribed: z.boolean() }),
  z.object({ type: z.literal('reminder'), channel: z.enum(['Email', 'SMS', 'None']) }),
  z.object({
    type: z.literal('invite'),
    email: z.string().trim().pipe(z.email('Please provide a valid email address.')),
  }),
  z.object({
    type: z.literal('contact'),
    message: z.string().trim().min(1, 'Message cannot be empty.'),
  }),
  z.object({
    type: z.literal('report'),
    reason: z.string().trim().min(1, 'Reason cannot be empty.'),
  }),
  z.object({ type: z.literal('cancel') }),
  z.object({ type: z.literal('restore') }),
]);

export type EventChange = z.infer<typeof eventChange>;

function applyChange(change: EventChange) {
  switch (change.type) {
    case 'subscribe':
      return toggleCommunitySubscription(undefined, change.subscribed);
    case 'reminder':
      return updateReminderPreference(change.channel);
    case 'invite':
      return inviteFriendToEvent(change.email);
    case 'contact':
      return sendHostMessage(change.message);
    case 'report':
      return reportEvent(change.reason);
    case 'cancel':
      return cancelEventRegistration();
    case 'restore':
      return restoreEventRegistration();
  }
}

export async function changeEvent(input: EventChange) {
  const result = eventChange.safeParse(input);
  if (!result.success) {
    return result.error.issues[0].message;
  }

  try {
    await applyChange(result.data);
  } catch (error) {
    return error instanceof ApiRequestError ? error.message : 'Unable to save. Please try again.';
  }

  revalidatePath('/');
  return null;
}
