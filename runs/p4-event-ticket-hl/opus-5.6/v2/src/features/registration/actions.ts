'use server';

import { z } from 'zod';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';
import { eventSlugSchema } from '@/lib/api/event-slug-schema';
import { runEventMutation } from '@/lib/api/run-event-mutation';
import type { ActionResult } from '@/types/action-result';
import type { ReminderChannel } from '@/types/event';

const registrationSchema = z.object({ eventSlug: eventSlugSchema });

const reminderSchema = z.object({
  eventSlug: eventSlugSchema,
  reminderChannel: z.enum(['Email', 'SMS', 'None'], 'Choose Email, SMS, or None.'),
});

const invitationSchema = z.object({
  eventSlug: eventSlugSchema,
  email: z.string().trim().pipe(z.email('Enter a valid email address.')),
});

export async function cancelRegistration(eventSlug: string): Promise<ActionResult> {
  return runEventMutation(registrationSchema, { eventSlug }, (registration) =>
    cancelEventRegistration(registration.eventSlug),
  );
}

export async function restoreRegistration(eventSlug: string): Promise<ActionResult> {
  return runEventMutation(registrationSchema, { eventSlug }, (registration) =>
    restoreEventRegistration(registration.eventSlug),
  );
}

export async function updateReminderChannel(
  eventSlug: string,
  reminderChannel: ReminderChannel,
): Promise<ActionResult> {
  return runEventMutation(reminderSchema, { eventSlug, reminderChannel }, (reminder) =>
    updateReminderPreference(reminder.reminderChannel, reminder.eventSlug),
  );
}

export async function inviteFriend(
  eventSlug: string,
  email: string,
): Promise<ActionResult> {
  return runEventMutation(invitationSchema, { eventSlug, email }, (invitation) =>
    inviteFriendToEvent(invitation.email, invitation.eventSlug),
  );
}
