'use server';

import { z } from 'zod';
import { reportEvent, sendHostMessage } from '@/lib/api/client';
import { runMutation } from '@/lib/api/run-mutation';

const hostMessageSchema = z.string().trim().min(1, 'Message cannot be empty.').max(2000, 'Message is too long.');
const reportReasonSchema = z.string().trim().min(1, 'Reason cannot be empty.').max(2000, 'Reason is too long.');

export async function sendMessageToHost(message: string) {
  return runMutation(hostMessageSchema, message, (hostMessage) => sendHostMessage(hostMessage));
}

export async function submitEventReport(reason: string) {
  return runMutation(reportReasonSchema, reason, (reportReason) => reportEvent(reportReason));
}
