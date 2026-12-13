'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { DEFAULT_EVENT_SLUG } from '@/config/env';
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

const subscribe = z.object({ kind: z.literal('subscribe'), subscribed: z.boolean() });
const remind = z.object({ kind: z.literal('remind'), channel: z.enum(['Email', 'SMS', 'None']) });
const mutation = z.discriminatedUnion('kind', [
  subscribe,
  remind,
  z.object({ kind: z.literal('cancel') }),
  z.object({ kind: z.literal('restore') }),
  z.object({ kind: z.literal('invite'), email: z.string().trim().pipe(z.email({ error: 'Enter a valid email address.' })) }),
  z.object({ kind: z.literal('contact'), message: z.string().trim().min(1, 'Enter a message.').max(2000) }),
  z.object({ kind: z.literal('report'), reason: z.string().trim().min(1, 'Enter a reason.').max(2000) }),
]);

export async function updateEvent(input: z.input<typeof mutation>): Promise<{
  error?: string;
  invitedEmails?: string[];
}> {
  const parsed = mutation.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const change = parsed.data;
  const slug = DEFAULT_EVENT_SLUG;
  let invitedEmails: string[] | undefined;

  try {
    switch (change.kind) {
      case 'subscribe': {
        await toggleCommunitySubscription(slug, change.subscribed);
        break;
      }
      case 'remind': {
        await updateReminderPreference(change.channel, slug);
        break;
      }
      case 'cancel': {
        await cancelEventRegistration(slug);
        break;
      }
      case 'restore': {
        await restoreEventRegistration(slug);
        break;
      }
      case 'invite': {
        ({ invitedEmails } = await inviteFriendToEvent(change.email, slug));
        break;
      }
      case 'contact': {
        await sendHostMessage(change.message, slug);
        break;
      }
      case 'report': {
        await reportEvent(change.reason, slug);
        break;
      }
    }
  } catch (error) {
    return { error: error instanceof ApiRequestError ? error.message : 'Something went wrong. Please try again.' };
  }

  revalidatePath('/');
  return { invitedEmails };
}
