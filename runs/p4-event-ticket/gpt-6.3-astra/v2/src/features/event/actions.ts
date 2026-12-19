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

const eventUpdate = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('subscribe'), value: z.boolean() }),
  z.strictObject({ kind: z.literal('cancel') }),
  z.strictObject({ kind: z.literal('restore') }),
  z.strictObject({
    kind: z.literal('reminder'),
    value: z.string().pipe(z.enum(['Email', 'SMS', 'None'], 'Choose Email, SMS, or None.')),
  }),
  z.strictObject({
    kind: z.literal('invite'),
    value: z.string().trim().pipe(z.email('Please provide a valid email address.')),
  }),
  z.strictObject({
    kind: z.literal('contact'),
    value: z.string().trim().min(1, 'Message cannot be empty.'),
  }),
  z.strictObject({
    kind: z.literal('report'),
    value: z.string().trim().min(1, 'Reason cannot be empty.'),
  }),
]);

export async function updateEvent(input: z.input<typeof eventUpdate>): Promise<{ error?: string }> {
  const result = eventUpdate.safeParse(input);
  if (!result.success) {
    return { error: result.error.issues[0].message };
  }

  const update = result.data;
  try {
    switch (update.kind) {
      case 'subscribe':
        await toggleCommunitySubscription(undefined, update.value);
        break;
      case 'cancel':
        await cancelEventRegistration();
        break;
      case 'restore':
        await restoreEventRegistration();
        break;
      case 'reminder':
        await updateReminderPreference(update.value);
        break;
      case 'invite':
        await inviteFriendToEvent(update.value);
        break;
      case 'contact':
        await sendHostMessage(update.value);
        break;
      case 'report':
        await reportEvent(update.value);
        break;
    }
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 400) {
      return { error: error.message };
    }

    return { error: 'Unable to save changes. Please try again.' };
  }

  revalidatePath('/');
  return {};
}
