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

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid event address.');
const mutationSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('subscription'), slug, subscribed: z.boolean() }),
  z.object({
    type: z.literal('reminder'),
    slug,
    reminderChannel: z.enum(['Email', 'SMS', 'None']),
  }),
  z.object({ type: z.literal('cancel'), slug }),
  z.object({ type: z.literal('restore'), slug }),
  z.object({
    type: z.literal('invite'),
    slug,
    email: z.string().trim().pipe(z.email('Enter a valid email address.')),
  }),
  z.object({
    type: z.literal('contact'),
    slug,
    message: z.string().trim().min(1, 'Enter a message.'),
  }),
  z.object({
    type: z.literal('report'),
    slug,
    reason: z.string().trim().min(1, 'Enter a reason.'),
  }),
]);

export type EventMutation = z.input<typeof mutationSchema>;
export type MutationResult = { ok: true } | { ok: false; error: string };

export async function mutateEvent(input: EventMutation): Promise<MutationResult> {
  const parsed = mutationSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid request.' };
  }

  const mutation = parsed.data;
  try {
    switch (mutation.type) {
      case 'subscription':
        await toggleCommunitySubscription(mutation.slug, mutation.subscribed);
        break;
      case 'reminder':
        await updateReminderPreference(mutation.reminderChannel, mutation.slug);
        break;
      case 'cancel':
        await cancelEventRegistration(mutation.slug);
        break;
      case 'restore':
        await restoreEventRegistration(mutation.slug);
        break;
      case 'invite':
        await inviteFriendToEvent(mutation.email, mutation.slug);
        break;
      case 'contact':
        await sendHostMessage(mutation.message, mutation.slug);
        break;
      case 'report':
        await reportEvent(mutation.reason, mutation.slug);
        break;
    }
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof ApiRequestError && error.status < 500
          ? error.message
          : 'Could not save your changes. Please try again.',
    };
  }

  revalidatePath('/');
  return { ok: true };
}
