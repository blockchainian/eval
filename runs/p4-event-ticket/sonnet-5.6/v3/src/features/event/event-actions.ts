'use server';

import { z } from 'zod';
import { runMutation } from '@/lib/actions/run-mutation';
import { reportEvent, sendHostMessage, toggleCommunitySubscription } from '@/lib/api/client';
import { DEFAULT_EVENT_SLUG } from '@/config/env';
import type { ActionResult } from '@/types/action';

const subscriptionSchema = z.boolean();
const hostMessageSchema = z.string().trim().min(1, 'Message cannot be empty.');
const reportReasonSchema = z.string().trim().min(1, 'Reason cannot be empty.');

export async function updateCommunitySubscription(isSubscribed: boolean): Promise<ActionResult> {
  const parsedSubscription = subscriptionSchema.safeParse(isSubscribed);
  if (!parsedSubscription.success) {
    return { ok: false, error: parsedSubscription.error.issues[0].message };
  }

  return runMutation(() =>
    toggleCommunitySubscription(DEFAULT_EVENT_SLUG, parsedSubscription.data),
  );
}

export async function sendMessageToHost(message: string): Promise<ActionResult> {
  const parsedMessage = hostMessageSchema.safeParse(message);
  if (!parsedMessage.success) {
    return { ok: false, error: parsedMessage.error.issues[0].message };
  }

  return runMutation(() => sendHostMessage(parsedMessage.data));
}

export async function reportEventReason(reason: string): Promise<ActionResult> {
  const parsedReason = reportReasonSchema.safeParse(reason);
  if (!parsedReason.success) {
    return { ok: false, error: parsedReason.error.issues[0].message };
  }

  return runMutation(() => reportEvent(parsedReason.data));
}
