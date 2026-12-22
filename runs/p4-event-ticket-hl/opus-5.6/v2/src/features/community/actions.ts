'use server';

import { z } from 'zod';
import { toggleCommunitySubscription } from '@/lib/api/client';
import { eventSlugSchema } from '@/lib/api/event-slug-schema';
import { runEventMutation } from '@/lib/api/run-event-mutation';
import type { ActionResult } from '@/types/action-result';

const subscriptionSchema = z.object({
  eventSlug: eventSlugSchema,
  isSubscribed: z.boolean(),
});

export async function updateCommunitySubscription(
  eventSlug: string,
  isSubscribed: boolean,
): Promise<ActionResult> {
  return runEventMutation(
    subscriptionSchema,
    { eventSlug, isSubscribed },
    (subscription) =>
      toggleCommunitySubscription(subscription.eventSlug, subscription.isSubscribed),
  );
}
