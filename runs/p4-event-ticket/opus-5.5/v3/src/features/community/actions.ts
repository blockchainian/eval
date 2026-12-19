'use server';

import { z } from 'zod';
import { executeMutation } from '@/lib/actions/execute-mutation';
import { toggleCommunitySubscription } from '@/lib/api/client';
import type { ActionState } from '@/types/action-state';

const subscriptionSchema = z.boolean({ error: 'Subscription state must be true or false.' });

export async function setCommunitySubscription(subscribed: boolean): Promise<ActionState> {
  return executeMutation(subscriptionSchema, subscribed, async (value) => {
    const result = await toggleCommunitySubscription(undefined, value);
    return result.isSubscribed ? 'Subscribed.' : 'Unsubscribed.';
  });
}
