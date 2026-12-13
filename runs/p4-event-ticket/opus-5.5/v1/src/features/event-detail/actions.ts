'use server';

import { revalidatePath } from 'next/cache';
import { reportEvent, sendHostMessage, toggleCommunitySubscription } from '@/lib/api/client';
import { toErrorState, type FormState } from '@/lib/form-state';
import {
  hostMessageSchema,
  reportSchema,
  subscriptionSchema,
} from '@/features/event-detail/schemas';

export async function setCommunitySubscription(
  subscribed: boolean,
): Promise<{ ok: boolean }> {
  const parsed = subscriptionSchema.safeParse(subscribed);
  if (!parsed.success) {
    return { ok: false };
  }

  try {
    await toggleCommunitySubscription(undefined, parsed.data);
  } catch {
    return { ok: false };
  }

  revalidatePath('/');
  return { ok: true };
}

export async function contactHost(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = hostMessageSchema.safeParse({ message: formData.get('message') });
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0].message };
  }

  try {
    await sendHostMessage(parsed.data.message);
  } catch (error) {
    return toErrorState(error, 'Your message could not be sent. Try again.');
  }

  return {
    status: 'success',
    message: 'Your message is on its way. The hosts will reply by email.',
  };
}

export async function reportEventIssue(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = reportSchema.safeParse({ reason: formData.get('reason') });
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0].message };
  }

  try {
    await reportEvent(parsed.data.reason);
  } catch (error) {
    return toErrorState(error, 'Your report could not be submitted. Try again.');
  }

  return {
    status: 'success',
    message: 'Thanks for letting us know. Our team will review this event.',
  };
}
