'use server';

import { z } from 'zod';
import { runEventMutation } from '@/lib/actions/run-event-mutation';
import { reportEvent, sendHostMessage, toggleCommunitySubscription } from '@/lib/api/client';
import type { ActionResult } from '@/types/action';

const communitySubscriptionSchema = z.boolean('Subscription must be on or off.');
const hostMessageSchema = z.string('Enter a message.').trim().min(1, 'Message cannot be empty.');
const reportReasonSchema = z.string('Enter a reason.').trim().min(1, 'Reason cannot be empty.');

export async function updateCommunitySubscription(isSubscribed: boolean): Promise<ActionResult> {
  return runEventMutation(communitySubscriptionSchema, isSubscribed, (parsedIsSubscribed) =>
    toggleCommunitySubscription(undefined, parsedIsSubscribed),
  );
}

export async function submitHostMessage(hostMessage: string): Promise<ActionResult> {
  return runEventMutation(hostMessageSchema, hostMessage, (parsedMessage) =>
    sendHostMessage(parsedMessage),
  );
}

export async function submitEventReport(reportReason: string): Promise<ActionResult> {
  return runEventMutation(reportReasonSchema, reportReason, (parsedReason) =>
    reportEvent(parsedReason),
  );
}
