'use server';

import { z } from 'zod';
import type { ActionState } from '@/lib/actions/action-state';
import { runMutation } from '@/lib/actions/run-mutation';
import { toggleCommunitySubscription } from '@/lib/api/client';

const subscriptionSchema = z.boolean({ error: 'Subscription must be on or off.' });

export async function setSubscription(subscribed: unknown): Promise<ActionState> {
  return runMutation(subscriptionSchema, subscribed, async (nextValue) => {
    const { isSubscribed } = await toggleCommunitySubscription(undefined, nextValue);
    return isSubscribed ? 'Subscribed.' : 'Unsubscribed.';
  });
}
