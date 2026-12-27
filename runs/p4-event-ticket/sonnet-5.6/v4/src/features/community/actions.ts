'use server';

import { z } from 'zod';
import { toggleCommunitySubscription } from '@/lib/api/client';
import { runMutation } from '@/lib/api/run-mutation';

export async function setCommunitySubscription(isSubscribed: boolean) {
  return runMutation(z.boolean(), isSubscribed, (subscribed) =>
    toggleCommunitySubscription(undefined, subscribed),
  );
}
