'use server';

import { z } from 'zod';
import { runEventMutation } from '@/lib/actions/run-event-mutation';
import {
  cancelEventRegistration,
  inviteFriendToEvent,
  restoreEventRegistration,
  updateReminderPreference,
} from '@/lib/api/client';
import type { ActionResult } from '@/types/action';
import type { ReminderChannel } from '@/types/event';

const eventSlugSchema = z.string().regex(/^[a-z0-9-]+$/, 'Unknown event.');

const reminderPreferenceSchema = z.object({
  eventSlug: eventSlugSchema,
  reminderChannel: z.enum(['Email', 'SMS', 'None'], 'Choose Email, SMS, or None.'),
});

const friendInvitationSchema = z.object({
  eventSlug: eventSlugSchema,
  friendEmail: z.string().trim().pipe(z.email('Enter a valid email address.')),
});

export async function cancelRegistration(eventSlug: string): Promise<ActionResult> {
  return runEventMutation(eventSlugSchema, eventSlug, cancelEventRegistration);
}

export async function restoreRegistration(eventSlug: string): Promise<ActionResult> {
  return runEventMutation(eventSlugSchema, eventSlug, restoreEventRegistration);
}

export async function saveReminderChannel(
  eventSlug: string,
  reminderChannel: ReminderChannel,
): Promise<ActionResult> {
  return runEventMutation(
    reminderPreferenceSchema,
    { eventSlug, reminderChannel },
    (reminderPreference) =>
      updateReminderPreference(reminderPreference.reminderChannel, reminderPreference.eventSlug),
  );
}

export async function inviteFriend(eventSlug: string, friendEmail: string): Promise<ActionResult> {
  return runEventMutation(
    friendInvitationSchema,
    { eventSlug, friendEmail },
    (friendInvitation) =>
      inviteFriendToEvent(friendInvitation.friendEmail, friendInvitation.eventSlug),
  );
}
