'use client';

import { useState, useTransition } from 'react';
import { DialogClose } from '@/components/ui/dialog';
import { updateEvent } from './actions';
import { Modal } from './modal';

export function CancelRegistration() {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');

  function cancel() {
    setError('');
    startTransition(async () => {
      const result = await updateEvent({ kind: 'cancel' });
      if (result.error) {
        setError(result.error);
      } else {
        setOpen(false);
      }
    });
  }

  return (
    <Modal
      open={open}
      onOpenChange={(value) => {
        if (value) {
          setError('');
        }
        setOpen(value);
      }}
      title="Cancel Registration?"
      description="This will notify the host and invalidate your ticket."
      trigger={<button className="text-control" type="button">canceling your registration</button>}
    >
      {error && <p className="action-error" role="alert">{error}</p>}
      <div className="modal-actions">
        <DialogClose className="event-button" disabled={pending}>Keep Registration</DialogClose>
        <button className="event-button danger-button" type="button" disabled={pending} onClick={cancel}>
          {pending ? 'Canceling…' : 'Cancel Registration'}
        </button>
      </div>
    </Modal>
  );
}

export function RestoreRegistration() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  function restore() {
    setError('');
    startTransition(async () => {
      const result = await updateEvent({ kind: 'restore' });
      if (result.error) {
        setError(result.error);
      }
    });
  }

  return (
    <>
      <button className="event-button primary-button" type="button" disabled={pending} onClick={restore}>
        {pending ? 'Registering…' : 'Register Again'}
      </button>
      {error && <p className="action-error" role="alert">{error}</p>}
    </>
  );
}
