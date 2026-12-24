'use server';

import { z } from 'zod';
import { toggleCommunitySubscription } from '@/lib/api/client';
import { runMutation } from '@/lib/api/run-mutation';
import type { ActionResult } from '@/types/action-result';

const subscribedSchema = z.boolean();

export async function updateSubscription(subscribed: boolean): Promise<ActionResult> {
  const parsedSubscribed = subscribedSchema.safeParse(subscribed);

  if (!parsedSubscribed.success) {
    return { status: 'error', message: 'Invalid subscription choice.' };
  }

  return runMutation(
    () => toggleCommunitySubscription(undefined, parsedSubscribed.data),
    parsedSubscribed.data ? 'Subscribed.' : 'Unsubscribed.',
  );
}
