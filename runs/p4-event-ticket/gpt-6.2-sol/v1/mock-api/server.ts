import http from 'node:http';
import { createInitialStoreState, type MockStoreState } from './fixture.ts';

const DEFAULT_PORT = 4010;
const EVENT_SLUG = 'ruby-sg-november-meetup';

function formatGoingSummary(totalCount: number, featuredNames: string[]): string {
  const lead = featuredNames.slice(0, 2);
  const remaining = Math.max(0, totalCount - lead.length);

  if (lead.length === 0) {
    return `${totalCount} going`;
  }

  if (remaining === 0) {
    return lead.join(' and ');
  }

  return `${lead.join(', ')} and ${remaining} others`;
}

function escapeIcsText(text: string): string {
  return text
    .replaceAll('\\', '\\\\')
    .replaceAll(/\r\n|\r|\n/g, '\\n')
    .replaceAll(',', '\\,')
    .replaceAll(';', '\\;');
}

function buildIcsCalendar(state: MockStoreState): string {
  const { event } = state;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Luma Benchmark//Event Ticket//EN',
    'BEGIN:VEVENT',
    `UID:${event.id}@rubysg.example`,
    'DTSTAMP:20241113T055500Z',
    'DTSTART:20241113T103000Z',
    'DTEND:20241113T123000Z',
    `SUMMARY:${escapeIcsText(event.title)}`,
    `LOCATION:${escapeIcsText(`${event.venue.name}, ${event.venue.address}`)}`,
    'DESCRIPTION:Build and deploy a Rails 8 app in under 30 mins by Ted Johansson.',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

function sendJson(
  res: http.ServerResponse,
  statusCode: number,
  payload: unknown,
): void {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

async function readJsonBody(
  req: http.IncomingMessage,
): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }

  if (chunks.length === 0) {
    return {};
  }

  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  if (!raw) {
    return {};
  }

  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Request body must be a JSON object.');
  }

  return parsed as Record<string, unknown>;
}

export function createMockApiServer() {
  let state: MockStoreState = createInitialStoreState();

  const server = http.createServer(async (req, res) => {
    const method = req.method ?? 'GET';
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const pathname = url.pathname;

    if (method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      });
      res.end();
      return;
    }

    try {
      if (method === 'GET' && pathname === '/api/health') {
        sendJson(res, 200, { status: 'ok' });
        return;
      }

      if (method === 'POST' && pathname === '/api/reset') {
        state = createInitialStoreState();
        sendJson(res, 200, { ok: true });
        return;
      }

      if (method === 'GET' && pathname === '/api/viewer') {
        sendJson(res, 200, state.viewer);
        return;
      }

      if (method === 'GET' && pathname === '/api/events') {
        sendJson(res, 200, {
          events: [
            {
              id: state.event.id,
              slug: state.event.slug,
              title: state.event.title,
              coverImageUrl: state.event.coverImageUrl,
              displayDate: state.event.schedule.displayDate,
              displayTimeRange: state.event.schedule.displayTimeRange,
              venueName: state.event.venue.name,
              registrationStatus: state.event.registration.status,
            },
          ],
        });
        return;
      }

      if (method === 'GET' && pathname === `/api/events/${EVENT_SLUG}`) {
        sendJson(res, 200, state.event);
        return;
      }

      if (method === 'GET' && pathname === `/api/events/${EVENT_SLUG}/ticket`) {
        sendJson(res, 200, state.ticket);
        return;
      }

      if (method === 'GET' && pathname === `/api/events/${EVENT_SLUG}/calendar.ics`) {
        const ics = buildIcsCalendar(state);
        res.writeHead(200, {
          'Content-Type': 'text/calendar; charset=utf-8',
          'Content-Disposition': `attachment; filename="${EVENT_SLUG}.ics"`,
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'no-store',
        });
        res.end(ics);
        return;
      }

      if (method === 'POST' && pathname === `/api/events/${EVENT_SLUG}/subscription`) {
        const body = await readJsonBody(req);
        const nextValue =
          typeof body.subscribed === 'boolean'
            ? body.subscribed
            : !state.event.presentedBy.isSubscribed;
        state.event.presentedBy.isSubscribed = nextValue;
        sendJson(res, 200, {
          communityId: state.event.presentedBy.id,
          isSubscribed: state.event.presentedBy.isSubscribed,
        });
        return;
      }

      if (
        method === 'POST' &&
        pathname === `/api/events/${EVENT_SLUG}/registration/cancel`
      ) {
        if (state.event.registration.status !== 'cancelled') {
          state.event.registration.status = 'cancelled';
          state.ticket.status = 'cancelled';
          state.event.going.totalCount = Math.max(0, state.event.going.totalCount - 1);
          state.event.going.summaryText = formatGoingSummary(
            state.event.going.totalCount,
            state.event.going.featured.map((person) => person.name),
          );
        }
        sendJson(res, 200, {
          registration: state.event.registration,
          ticket: state.ticket,
          going: state.event.going,
        });
        return;
      }

      if (
        method === 'POST' &&
        pathname === `/api/events/${EVENT_SLUG}/registration/restore`
      ) {
        if (state.event.registration.status !== 'going') {
          state.event.registration.status = 'going';
          state.ticket.status = 'valid';
          state.event.going.totalCount += 1;
          state.event.going.summaryText = formatGoingSummary(
            state.event.going.totalCount,
            state.event.going.featured.map((person) => person.name),
          );
        }
        sendJson(res, 200, {
          registration: state.event.registration,
          ticket: state.ticket,
          going: state.event.going,
        });
        return;
      }

      if (
        method === 'PATCH' &&
        pathname === `/api/events/${EVENT_SLUG}/registration/reminder`
      ) {
        const body = await readJsonBody(req);
        const channel = body.reminderChannel;
        if (channel !== 'Email' && channel !== 'SMS' && channel !== 'None') {
          sendJson(res, 400, {
            error: 'reminderChannel must be "Email", "SMS", or "None".',
          });
          return;
        }

        state.event.registration.readiness.reminderChannel = channel;
        state.event.registration.readiness.summary = `Profile Complete · Reminder: ${channel}`;
        sendJson(res, 200, {
          readiness: state.event.registration.readiness,
        });
        return;
      }

      if (method === 'POST' && pathname === `/api/events/${EVENT_SLUG}/invite`) {
        const body = await readJsonBody(req);
        const email = typeof body.email === 'string' ? body.email.trim() : '';
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          sendJson(res, 400, { error: 'Please provide a valid email address.' });
          return;
        }

        if (!state.event.registration.invitedEmails.includes(email)) {
          state.event.registration.invitedEmails.push(email);
        }
        sendJson(res, 200, {
          ok: true,
          invitedEmail: email,
          invitedEmails: state.event.registration.invitedEmails,
        });
        return;
      }

      if (method === 'GET' && pathname === `/api/events/${EVENT_SLUG}/contact-host`) {
        sendJson(res, 200, { messages: state.hostMessages });
        return;
      }

      if (method === 'POST' && pathname === `/api/events/${EVENT_SLUG}/contact-host`) {
        const body = await readJsonBody(req);
        const message = typeof body.message === 'string' ? body.message.trim() : '';
        if (!message) {
          sendJson(res, 400, { error: 'Message cannot be empty.' });
          return;
        }

        const entry = {
          id: `msg_${state.hostMessages.length + 1}`,
          message,
          createdAt: new Date().toISOString(),
        };
        state.hostMessages.push(entry);
        sendJson(res, 201, { ok: true, entry });
        return;
      }

      if (method === 'GET' && pathname === `/api/events/${EVENT_SLUG}/report`) {
        sendJson(res, 200, { reports: state.reports });
        return;
      }

      if (method === 'POST' && pathname === `/api/events/${EVENT_SLUG}/report`) {
        const body = await readJsonBody(req);
        const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
        if (!reason) {
          sendJson(res, 400, { error: 'Reason cannot be empty.' });
          return;
        }

        const entry = {
          id: `rpt_${state.reports.length + 1}`,
          reason,
          createdAt: new Date().toISOString(),
        };
        state.reports.push(entry);
        sendJson(res, 201, { ok: true, entry });
        return;
      }

      sendJson(res, 404, { error: `Not found: ${method} ${pathname}` });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unexpected server error';
      sendJson(res, 400, { error: message });
    }
  });

  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.MOCK_API_PORT ?? DEFAULT_PORT);
  const host = process.env.MOCK_API_HOST ?? '127.0.0.1';
  const server = createMockApiServer();
  server.listen(port, host, () => {
    console.log(`Mock API server listening at http://${host}:${port}`);
  });
}
