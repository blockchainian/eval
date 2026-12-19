'use client';

import { Forward } from 'lucide-react';
import { useActionState, useId, useState } from 'react';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { contactHost, sendInvite, submitReport } from '@/features/event/actions';

const forms = {
  invite: { title: 'Invite a Friend', label: 'Email', button: 'Send Invite', success: 'Invitation sent.', action: sendInvite },
  contact: { title: 'Contact the Host', label: 'Message', button: 'Send Message', success: 'Message sent.', action: contactHost },
  report: { title: 'Report Event', label: 'Reason', button: 'Submit Report', success: 'Report submitted.', action: submitReport },
};

type Kind = keyof typeof forms;

function EventForm({ kind }: { kind: Kind }) {
  const { label, button, success, action } = forms[kind];
  const id = useId();
  const [value, setValue] = useState('');
  const [result, submit, pending] = useActionState(async (_previous: Awaited<ReturnType<typeof action>> | null, data: FormData) => {
    const result = await action(data.get('value'));
    if (result.ok) {
      setValue('');
    }
    return result;
  }, null);

  return (
    <form className="dialog-form" action={submit} noValidate>
      <label htmlFor={id}>{label}</label>
      {kind === 'invite'
        ? <input id={id} name="value" type="email" autoComplete="email" value={value} onChange={(e) => setValue(e.target.value)} />
        : <textarea id={id} name="value" rows={4} value={value} onChange={(e) => setValue(e.target.value)} />}
      {result && (result.ok
        ? <p role="status">{success}</p>
        : <p className="form-error" role="alert">{result.error}</p>)}
      <div className="dialog-buttons">
        <DialogClose className="dialog-button">Close</DialogClose>
        <button className="dialog-button primary-button" type="submit" disabled={pending}>{button}</button>
      </div>
    </form>
  );
}

export function EventFormDialog({ kind }: { kind: Kind }) {
  const [open, setOpen] = useState(false);
  const invite = kind === 'invite';

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={invite ? 'soft-control invite-control' : 'sidebar-action'}>
        {invite && <Forward size={16} />}{forms[kind].title}
      </DialogTrigger>
      <DialogContent className="action-dialog">
        <DialogTitle>{forms[kind].title}</DialogTitle>
        {open && <EventForm kind={kind} />}
      </DialogContent>
    </Dialog>
  );
}
