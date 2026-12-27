import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { createMockApiServer } from './server.ts';

async function withServer(run: (baseUrl: string) => Promise<void>) {
  const server = createMockApiServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
}

test('mock API serves exact event detail, viewer, and ticket payloads', async () => {
  await withServer(async (baseUrl) => {
    const [viewerRes, eventRes, ticketRes] = await Promise.all([
      fetch(`${baseUrl}/api/viewer`),
      fetch(`${baseUrl}/api/events/ruby-sg-november-meetup`),
      fetch(`${baseUrl}/api/events/ruby-sg-november-meetup/ticket`),
    ]);

    assert.equal(viewerRes.status, 200);
    assert.equal(eventRes.status, 200);
    assert.equal(ticketRes.status, 200);

    const viewer = await viewerRes.json();
    const event = await eventRes.json();
    const ticket = await ticketRes.json();

    assert.equal(viewer.name, 'Alex Smith');
    assert.equal(viewer.email, 'alexsmith.mobbin+1@gmail.com');
    assert.equal(event.title, 'Ruby SG November Meetup');
    assert.equal(event.venue.name, 'ARC 380');
    assert.equal(event.going.totalCount, 37);
    assert.equal(event.going.featured.length, 6);
    assert.equal(event.hostedBy.length, 2);
    assert.equal(event.registration.status, 'going');
    assert.equal(ticket.eventTitle, 'Ruby SG November Meetup');
    assert.equal(ticket.attendeeName, 'Alex Smith');
    assert.equal(ticket.qrCodeImageUrl, '/images/ticket-qr.png');
  });
});

test('mock API mutations update state and reset cleanly', async () => {
  await withServer(async (baseUrl) => {
    const cancelRes = await fetch(
      `${baseUrl}/api/events/ruby-sg-november-meetup/registration/cancel`,
      { method: 'POST' },
    );
    assert.equal(cancelRes.status, 200);
    const cancelled = await cancelRes.json();
    assert.equal(cancelled.registration.status, 'cancelled');
    assert.equal(cancelled.going.totalCount, 36);
    assert.equal(cancelled.ticket.status, 'cancelled');

    const reminderRes = await fetch(
      `${baseUrl}/api/events/ruby-sg-november-meetup/registration/reminder`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reminderChannel: 'SMS' }),
      },
    );
    assert.equal(reminderRes.status, 200);
    const reminderData = await reminderRes.json();
    assert.equal(reminderData.readiness.reminderChannel, 'SMS');

    const icsRes = await fetch(
      `${baseUrl}/api/events/ruby-sg-november-meetup/calendar.ics`,
    );
    assert.equal(icsRes.status, 200);
    assert.match(icsRes.headers.get('content-type') ?? '', /text\/calendar/);
    const icsText = await icsRes.text();
    assert.match(icsText, /BEGIN:VCALENDAR/);
    assert.match(icsText, /Ruby SG November Meetup/);

    const resetRes = await fetch(`${baseUrl}/api/reset`, { method: 'POST' });
    assert.equal(resetRes.status, 200);

    const eventAfterReset = await (
      await fetch(`${baseUrl}/api/events/ruby-sg-november-meetup`)
    ).json();
    assert.equal(eventAfterReset.registration.status, 'going');
    assert.equal(eventAfterReset.going.totalCount, 37);
    assert.equal(eventAfterReset.registration.readiness.reminderChannel, 'Email');
  });
});
