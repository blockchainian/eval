'use server';

import { z } from 'zod';
import { rejectInput, runApiAction } from '@/lib/actions/run-api-action';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';
import { eventSlugSchema } from '@/lib/validation/event-slug';
import { REMINDER_CHANNELS } from '@/features/registration/reminder-channels';
import type { ActionResult } from '@/types/action-result';

const registrationSchema = z.object({ slug: eventSlugSchema });

const reminderSchema = z.object({
  slug: eventSlugSchema,
  reminderChannel: z.enum(REMINDER_CHANNELS, 'Choose Email, SMS, or None.'),
});

const inviteSchema = z.object({
  slug: eventSlugSchema,
  email: z.string().trim().pipe(z.email('Please enter a valid email address.')),
});

export async function cancelRegistrationAction(slug: string): Promise<ActionResult> {
  const input = registrationSchema.safeParse({ slug });
  if (!input.success) {
    return rejectInput(input.error.issues[0]?.message);
  }

  return runApiAction(
    () => cancelEventRegistration(input.data.slug),
    'Your registration has been cancelled.',
  );
}

export async function restoreRegistrationAction(slug: string): Promise<ActionResult> {
  const input = registrationSchema.safeParse({ slug });
  if (!input.success) {
    return rejectInput(input.error.issues[0]?.message);
  }

  return runApiAction(
    () => restoreEventRegistration(input.data.slug),
    'You are registered again.',
  );
}

export async function updateReminderAction(
  slug: string,
  reminderChannel: string,
): Promise<ActionResult> {
  const input = reminderSchema.safeParse({ slug, reminderChannel });
  if (!input.success) {
    return rejectInput(input.error.issues[0]?.message);
  }

  return runApiAction(
    () => updateReminderPreference(input.data.reminderChannel, input.data.slug),
    'Reminder preference saved.',
  );
}

export async function inviteFriendAction(
  slug: string,
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const input = inviteSchema.safeParse({ slug, email: formData.get('email') });
  if (!input.success) {
    return rejectInput(input.error.issues[0]?.message);
  }

  return runApiAction(
    () => inviteFriendToEvent(input.data.email, input.data.slug),
    `Invitation sent to ${input.data.email}.`,
  );
}
