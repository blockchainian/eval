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

async function mutate<Output>(operation: () => Promise<Output>) {
  try {
    const result = await operation();
    revalidatePath('/');
    return { ok: true as const, result };
  } catch (error) {
    return {
      ok: false as const,
      error: error instanceof ApiRequestError ? error.message : 'Something went wrong. Please try again.',
    };
  }
}

export async function changeSubscription(subscribed: boolean) {
  const parsed = z.boolean().safeParse(subscribed);
  if (!parsed.success) {
    return { ok: false as const, error: 'Choose a valid subscription state.' };
  }
  return mutate(() => toggleCommunitySubscription(undefined, parsed.data));
}

export async function changeRegistration(status: 'going' | 'cancelled') {
  const parsed = z.enum(['going', 'cancelled']).safeParse(status);
  if (!parsed.success) {
    return { ok: false as const, error: 'Choose a valid registration state.' };
  }
  return mutate(parsed.data === 'going' ? restoreEventRegistration : cancelEventRegistration);
}

export async function changeReminder(reminderChannel: string) {
  const parsed = z.enum(['Email', 'SMS', 'None']).safeParse(reminderChannel);
  if (!parsed.success) {
    return { ok: false as const, error: 'Choose Email, SMS, or None.' };
  }
  return mutate(() => updateReminderPreference(parsed.data));
}

export async function sendInvitation(email: string) {
  const parsed = z.string().trim().email().safeParse(email);
  if (!parsed.success) {
    return { ok: false as const, error: 'Please provide a valid email address.' };
  }
  return mutate(() => inviteFriendToEvent(parsed.data));
}

export async function contactHost(message: string) {
  const parsed = z.string().trim().min(1).safeParse(message);
  if (!parsed.success) {
    return { ok: false as const, error: 'Message cannot be empty.' };
  }
  return mutate(() => sendHostMessage(parsed.data));
}

export async function submitReport(reason: string) {
  const parsed = z.string().trim().min(1).safeParse(reason);
  if (!parsed.success) {
    return { ok: false as const, error: 'Reason cannot be empty.' };
  }
  return mutate(() => reportEvent(parsed.data));
}
