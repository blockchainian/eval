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
  z.object({ kind: z.literal('subscription'), subscribed: z.boolean() }),
  z.object({ kind: z.literal('reminder'), channel: z.enum(['Email', 'SMS', 'None']) }),
  z.object({ kind: z.literal('cancel') }),
  z.object({ kind: z.literal('restore') }),
  z.object({
    kind: z.literal('invite'),
    value: z.string().trim().pipe(z.email('Please provide a valid email address.')),
  }),
  z.object({ kind: z.literal('contact'), value: z.string().trim().min(1, 'Message cannot be empty.') }),
  z.object({ kind: z.literal('report'), value: z.string().trim().min(1, 'Reason cannot be empty.') }),
]);

type Mutation = z.infer<typeof mutationSchema>;

export type MutationResult =
  | { ok: true }
  | { ok: false; error: string; field?: 'value' };

export async function updateEvent(input: Mutation): Promise<MutationResult> {
  const parsed = mutationSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      error: issue.path[0] === 'value' ? issue.message : 'Please choose a valid option.',
      field: issue.path[0] === 'value' ? 'value' : undefined,
    };
  }

  const mutation = parsed.data;
  try {
    switch (mutation.kind) {
      case 'subscription':
        await toggleCommunitySubscription(undefined, mutation.subscribed);
        break;
      case 'reminder':
        await updateReminderPreference(mutation.channel);
        break;
      case 'cancel':
        await cancelEventRegistration();
        break;
      case 'restore':
        await restoreEventRegistration();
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
    return {
      ok: false,
      error: error instanceof ApiRequestError && error.status === 400
        ? error.message
        : 'Something went wrong. Please try again.',
    };
  }

  revalidatePath('/');
  return { ok: true };
}
