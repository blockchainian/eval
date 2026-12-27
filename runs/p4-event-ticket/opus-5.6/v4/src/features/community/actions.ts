'use server';

import { z } from 'zod';
import { runEventMutation } from '@/lib/actions/run-event-mutation';
import { toggleCommunitySubscription } from '@/lib/api/client';
import type { ActionResult } from '@/types/action-result';

const isSubscribedSchema = z.boolean({ error: 'Choose whether to subscribe.' });

export async function updateSubscriptionAction(
  subscribed: boolean,
): Promise<ActionResult> {
  return runEventMutation(isSubscribedSchema, subscribed, (isSubscribed) =>
    toggleCommunitySubscription(undefined, isSubscribed),
  );
}
