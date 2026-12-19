'use server';

import { z } from 'zod';
import { runAction } from '@/lib/actions/run-action';
import { toggleCommunitySubscription } from '@/lib/api/client';
import type { ActionState } from '@/types/action-state';

const subscribedSchema = z.boolean({ error: 'Subscription state must be true or false.' });

export async function setSubscription(subscribed: boolean): Promise<ActionState> {
  return runAction(
    subscribedSchema,
    subscribed,
    (value) => toggleCommunitySubscription(undefined, value),
    subscribed ? 'Subscribed.' : 'Unsubscribed.',
  );
}
