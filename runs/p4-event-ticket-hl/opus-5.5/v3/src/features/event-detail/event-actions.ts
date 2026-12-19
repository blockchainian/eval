'use server';

import { z } from 'zod';
import type { ActionResult } from '@/lib/actions/action-result';
import { runMutation } from '@/lib/actions/run-mutation';
import { reportEvent, sendHostMessage, toggleCommunitySubscription } from '@/lib/api/client';

const subscriptionSchema = z.boolean({ error: 'Subscription state must be true or false.' });

function requiredText(emptyMessage: string) {
  return z
    .string({ error: emptyMessage })
    .trim()
    .min(1, { error: emptyMessage })
    .max(2000, { error: 'Keep it under 2000 characters.' });
}

const contactHostSchema = z.object({ message: requiredText('Write a message for the host.') });
const reportSchema = z.object({ reason: requiredText('Tell us why you are reporting this event.') });

export async function toggleSubscription(subscribed: unknown): Promise<ActionResult> {
  return runMutation(subscriptionSchema, subscribed, async (next) => {
    const { isSubscribed } = await toggleCommunitySubscription(undefined, next);
    return isSubscribed ? 'Subscribed.' : 'Unsubscribed.';
  });
}

export async function contactHost(
  formData: FormData,
): Promise<ActionResult> {
  return runMutation(contactHostSchema, { message: formData.get('message') }, async ({ message }) => {
    await sendHostMessage(message);
    return 'Your message has been sent to the hosts.';
  });
}

export async function fileReport(
  formData: FormData,
): Promise<ActionResult> {
  return runMutation(reportSchema, { reason: formData.get('reason') }, async ({ reason }) => {
    await reportEvent(reason);
    return 'Thanks, our team will review this event.';
  });
}
