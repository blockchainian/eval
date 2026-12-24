'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { reportEvent, sendHostMessage, toggleCommunitySubscription } from '@/lib/api/client';
import type { ActionState } from '@/types/action';

const subscribedSchema = z.boolean();
const hostMessageSchema = z.string().trim().min(1, 'Message cannot be empty.');
const reportReasonSchema = z.string().trim().min(1, 'Reason cannot be empty.');

export async function setCommunitySubscription(subscribed: boolean): Promise<void> {
  await toggleCommunitySubscription(undefined, subscribedSchema.parse(subscribed));
  revalidatePath('/');
}

export async function submitHostMessage(_previousState: ActionState, formData: FormData): Promise<ActionState> {
  const parsedMessage = hostMessageSchema.safeParse(formData.get('message'));
  if (!parsedMessage.success) {
    return { status: 'error', message: parsedMessage.error.issues[0].message };
  }

  try {
    await sendHostMessage(parsedMessage.data);
  } catch {
    return { status: 'error', message: 'Something went wrong. Please try again.' };
  }

  revalidatePath('/');
  return { status: 'success', message: 'Your message was sent to the host.' };
}

export async function submitEventReport(_previousState: ActionState, formData: FormData): Promise<ActionState> {
  const parsedReason = reportReasonSchema.safeParse(formData.get('reason'));
  if (!parsedReason.success) {
    return { status: 'error', message: parsedReason.error.issues[0].message };
  }

  try {
    await reportEvent(parsedReason.data);
  } catch {
    return { status: 'error', message: 'Something went wrong. Please try again.' };
  }

  revalidatePath('/');
  return { status: 'success', message: 'Your report was submitted.' };
}
