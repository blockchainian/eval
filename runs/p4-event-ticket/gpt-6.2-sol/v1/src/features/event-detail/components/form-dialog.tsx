'use client';

import { Send } from 'lucide-react';
import { useActionState, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { updateEvent } from '@/features/event-detail/actions';

const fields = {
  invite: { title: 'Invite a Friend', label: 'Email address', submit: 'Send Invitation', success: 'Invitation sent.' },
  contact: { title: 'Contact the Host', label: 'Message', submit: 'Send Message', success: 'Your message was sent to the hosts.' },
  report: { title: 'Report Event', label: 'Reason', submit: 'Send Report', success: 'Your report was submitted.' },
};

type FormKind = keyof typeof fields;
type FormState = {
  error?: string;
  sent?: boolean;
  invitedEmails: string[];
};

function MessageForm({ kind, invitedEmails }: { kind: FormKind; invitedEmails: string[] }) {
  const details = fields[kind];
  const [value, setValue] = useState('');
  const [state, submit, pending] = useActionState<FormState, FormData>(async (previous, data) => {
    const value = String(data.get('value') ?? '');
    const input = kind === 'invite' ? { kind, email: value }
      : kind === 'contact' ? { kind, message: value } : { kind, reason: value };
    const result = await updateEvent(input);

    if (!result.error) {
      setValue('');
    }

    return {
      error: result.error,
      sent: !result.error,
      invitedEmails: result.invitedEmails ?? previous.invitedEmails,
    };
  }, { invitedEmails });

  return (
    <>
      <form action={submit} className="dialog-form" noValidate>
        <label htmlFor={kind}>{details.label}</label>
        {kind === 'invite'
          ? <input id={kind} name="value" type="email" autoComplete="email" value={value} onChange={(event) => setValue(event.target.value)} readOnly={pending} aria-invalid={Boolean(state.error)} aria-describedby={state.error ? kind + '-error' : undefined} />
          : <textarea id={kind} name="value" rows={4} maxLength={2000} value={value} onChange={(event) => setValue(event.target.value)} readOnly={pending} aria-invalid={Boolean(state.error)} aria-describedby={state.error ? kind + '-error' : undefined} />}
        {state.error && <p id={kind + '-error'} className="form-feedback" role="alert">{state.error}</p>}
        <Button type="submit" disabled={pending}>{pending ? 'Sending…' : details.submit}</Button>
      </form>
      {state.sent && <p className="form-feedback" role="status">{details.success}</p>}
      {state.invitedEmails.length > 0 && (
        <div className="invited-list">
          <h3>Invited</h3>
          <ul>{state.invitedEmails.map((email) => <li key={email}>{email}</li>)}</ul>
        </div>
      )}
    </>
  );
}

export function FormDialog({ kind, invitedEmails = [] }: { kind: FormKind; invitedEmails?: string[] }) {
  const details = fields[kind];

  return (
    <Modal
      title={details.title}
      triggerProps={{ className: kind === 'invite' ? 'ticket-invite' : 'text-control' }}
      trigger={<>{kind === 'invite' && <Send size={15} />} {details.title}</>}
    >
      <MessageForm kind={kind} invitedEmails={invitedEmails} />
    </Modal>
  );
}
