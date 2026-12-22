'use server';

import { z } from 'zod';
import { toggleCommunitySubscription } from '@/lib/api/client';
import { eventSlugSchema } from '@/lib/api/event-slug-schema';
import { mutateEventPage } from '@/lib/api/mutate-event-page';
import type { MutationResult } from '@/types/mutation-result';

const subscriptionSchema = z.object({
  eventSlug: eventSlugSchema,
  isSubscribed: z.boolean(),
});

export async function updateSubscriptionAction(
  subscription: z.input<typeof subscriptionSchema>,
): Promise<MutationResult> {
  const parsedSubscription = subscriptionSchema.safeParse(subscription);
  if (!parsedSubscription.success) {
    return { status: 'error', errorMessage: parsedSubscription.error.issues[0].message };
  }

  const { eventSlug, isSubscribed } = parsedSubscription.data;
  return mutateEventPage(() => toggleCommunitySubscription(eventSlug, isSubscribed));
}
