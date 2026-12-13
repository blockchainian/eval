'use client';

import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import { ChevronRight } from 'lucide-react';
import { useId, useOptimistic, useState, useTransition } from 'react';
import {
  Dialog,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { setReminderChannel } from '@/features/registration/actions';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';

interface ReadinessRowProps {
  readiness: RegistrationReadiness;
  attendeeEmail: string;
}

const reminderOptions: { value: ReminderChannel; label: string; hint: (email: string) => string }[] = [
  { value: 'Email', label: 'Email', hint: (email) => `Sent to ${email}` },
  { value: 'SMS', label: 'SMS', hint: () => 'Sent by text message to your phone' },
  { value: 'None', label: 'None', hint: () => "We won't send you a reminder" },
];

export function ReadinessRow({ readiness, attendeeEmail }: ReadinessRowProps) {
  const [channel, setOptimisticChannel] = useOptimistic(readiness.reminderChannel);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const labelId = useId();
  const summary = channel === readiness.reminderChannel ? readiness.summary : describeReadiness(readiness, channel);

  function choose(value: unknown) {
    const next = value as ReminderChannel;
    setError(null);

    startTransition(async () => {
      setOptimisticChannel(next);
      const result = await setReminderChannel(next);
      if (!result.ok) {
        setError(result.message);
      }
    });
  }

  return (
    <Dialog>
      <DialogTrigger className="group flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-b-2xl px-4 py-3 text-left transition-colors outline-none hover:bg-ink/[0.025] focus-visible:ring-2 focus-visible:ring-ink/30 focus-visible:ring-inset md:px-5">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-ink">{readiness.title}</span>
          <span className="block truncate text-[13px] text-ink-secondary">{summary}</span>
        </span>
        <ChevronRight
          aria-hidden
          className="size-4 shrink-0 text-ink-tertiary transition-transform group-hover:translate-x-0.5"
        />
      </DialogTrigger>
      <DialogContent>
        <DialogCloseButton />
        <DialogTitle className="pr-8">{readiness.title}</DialogTitle>
        <DialogDescription className="mt-1">
          {readiness.profileComplete ? 'Your profile is complete.' : 'Your profile is incomplete.'}{' '}
          Choose how you&apos;d like to be reminded before the event starts.
        </DialogDescription>
        <p id={labelId} className="mt-4 text-sm font-medium text-ink">
          Reminder
        </p>
        <RadioGroup
          aria-labelledby={labelId}
          value={channel}
          onValueChange={choose}
          className="mt-2 flex flex-col overflow-hidden rounded-xl border border-hairline"
        >
          {reminderOptions.map((option) => (
            <label
              key={option.value}
              className="flex min-h-14 cursor-pointer items-center gap-3 border-t border-hairline px-3.5 py-2.5 transition-colors first:border-t-0 hover:bg-card has-[[data-checked]]:bg-card"
            >
              <Radio.Root
                value={option.value}
                className="flex size-[18px] shrink-0 items-center justify-center rounded-full border border-ink/25 bg-elevated outline-none focus-visible:ring-2 focus-visible:ring-ink/30 focus-visible:ring-offset-2 data-[checked]:border-ink data-[checked]:bg-ink"
              >
                <Radio.Indicator className="size-1.5 rounded-full bg-white data-[unchecked]:hidden" />
              </Radio.Root>
              <span className="min-w-0">
                <span className="block text-sm font-medium text-ink">{option.label}</span>
                <span className="block truncate text-[13px] text-ink-secondary">
                  {option.hint(attendeeEmail)}
                </span>
              </span>
            </label>
          ))}
        </RadioGroup>
        <p aria-live="polite" className="min-h-5 pt-2 text-[13px] text-ink-secondary">
          {error ? <span className="text-destructive">{error}</span> : `Reminder: ${channel}`}
        </p>
      </DialogContent>
    </Dialog>
  );
}

function describeReadiness(readiness: RegistrationReadiness, channel: ReminderChannel) {
  const profile = readiness.profileComplete ? 'Profile Complete' : 'Profile Incomplete';
  return `${profile} · Reminder: ${channel}`;
}
