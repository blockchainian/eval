'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  reportEvent,
  restoreEventRegistration,
  sendHostMessage,
  toggleCommunitySubscription,
  updateReminderPreference,
} from '@/lib/api/client';
import type { ActionState } from '@/features/event/actions/action-state';

const subscriptionSchema = z.boolean();

const reminderChannelSchema = z.enum(['Email', 'SMS', 'None']);

const inviteSchema = z.object({
  email: z.email({ error: 'Enter a valid email address.' }),
});

const hostMessageSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, { error: 'Write a message for the host.' })
    .max(1000, { error: 'Keep your message under 1000 characters.' }),
});

const reportSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, { error: 'Tell us why you are reporting this event.' })
    .max(1000, { error: 'Keep your reason under 1000 characters.' }),
});

function readField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

function toErrorState(error: unknown): ActionState {
  const message = error instanceof Error ? error.message : 'Something went wrong. Try again.';
  return { status: 'error', message };
}

export async function setSubscription(subscribed: boolean): Promise<ActionState> {
  const parsed = subscriptionSchema.safeParse(subscribed);
  if (!parsed.success) {
    return { status: 'error', message: 'Invalid subscription value.' };
  }

  try {
    const result = await toggleCommunitySubscription(undefined, parsed.data);
    revalidatePath('/');
    return {
      status: 'success',
      message: result.isSubscribed ? 'Subscribed.' : 'Unsubscribed.',
    };
  } catch (error) {
    return toErrorState(error);
  }
}

export async function setReminderChannel(channel: string): Promise<ActionState> {
  const parsed = reminderChannelSchema.safeParse(channel);
  if (!parsed.success) {
    return { status: 'error', message: 'Choose Email, SMS, or None.' };
  }

  try {
    const { readiness } = await updateReminderPreference(parsed.data);
    revalidatePath('/');
    return { status: 'success', message: readiness.summary };
  } catch (error) {
    return toErrorState(error);
  }
}

export async function cancelRegistration(): Promise<ActionState> {
  try {
    await cancelEventRegistration();
    revalidatePath('/');
    return { status: 'success', message: 'Your registration has been cancelled.' };
  } catch (error) {
    return toErrorState(error);
  }
}

export async function restoreRegistration(): Promise<ActionState> {
  try {
    await restoreEventRegistration();
    revalidatePath('/');
    return { status: 'success', message: 'You are registered again.' };
  } catch (error) {
    return toErrorState(error);
  }
}

export async function inviteFriend(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = inviteSchema.safeParse({ email: readField(formData, 'email') });
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0].message };
  }

  try {
    const result = await inviteFriendToEvent(parsed.data.email);
    revalidatePath('/');
    return { status: 'success', message: `Invitation sent to ${result.invitedEmail}.` };
  } catch (error) {
    return toErrorState(error);
  }
}

export async function contactHost(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = hostMessageSchema.safeParse({ message: readField(formData, 'message') });
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0].message };
  }

  try {
    await sendHostMessage(parsed.data.message);
    revalidatePath('/');
    return { status: 'success', message: 'Your message has been sent to the host.' };
  } catch (error) {
    return toErrorState(error);
  }
}

export async function submitEventReport(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = reportSchema.safeParse({ reason: readField(formData, 'reason') });
  if (!parsed.success) {
    return { status: 'error', message: parsed.error.issues[0].message };
  }

  try {
    await reportEvent(parsed.data.reason);
    revalidatePath('/');
    return { status: 'success', message: 'Thanks. Our team will review this event.' };
  } catch (error) {
    return toErrorState(error);
  }
}
