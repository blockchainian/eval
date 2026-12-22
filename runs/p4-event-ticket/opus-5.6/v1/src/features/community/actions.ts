'use server';

import { z } from 'zod';
import { toggleCommunitySubscription } from '@/lib/api/client';
import { eventSlugSchema } from '@/lib/api/event-slug-schema';
import { runMutation } from '@/lib/api/run-mutation';
import type { MutationResult } from '@/types/mutation';

const subscriptionSchema = z.object({
  eventSlug: eventSlugSchema,
  isSubscribed: z.boolean('Choose whether to subscribe.'),
});

export async function updateSubscriptionAction(
  subscription: z.infer<typeof subscriptionSchema>,
): Promise<MutationResult> {
  return runMutation(subscriptionSchema, subscription, ({ eventSlug, isSubscribed }) =>
    toggleCommunitySubscription(eventSlug, isSubscribed),
  );
}
