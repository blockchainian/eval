'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { reportEvent, sendHostMessage, toggleCommunitySubscription } from '@/lib/api/client';

export async function setSubscription(subscribed: boolean) {
  const subscription = z.boolean().safeParse(subscribed);
  if (!subscription.success) {
    return 'Invalid subscription setting.';
  }

  try {
    await toggleCommunitySubscription(undefined, subscription.data);
  } catch {
    return 'Could not update your subscription. Please try again.';
  }

  revalidatePath('/');
  return null;
}

const nonEmptyText = z.string().trim().min(1);

export async function contactHost(message: string) {
  const hostMessage = nonEmptyText.safeParse(message);
  if (!hostMessage.success) {
    return 'Message cannot be empty.';
  }

  try {
    await sendHostMessage(hostMessage.data);
  } catch {
    return 'Could not send your message. Please try again.';
  }

  revalidatePath('/');
  return null;
}

export async function submitReport(reason: string) {
  const reportReason = nonEmptyText.safeParse(reason);
  if (!reportReason.success) {
    return 'Reason cannot be empty.';
  }

  try {
    await reportEvent(reportReason.data);
  } catch {
    return 'Could not submit your report. Please try again.';
  }

  revalidatePath('/');
  return null;
}
