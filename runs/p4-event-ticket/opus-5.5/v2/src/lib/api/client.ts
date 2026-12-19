import 'server-only';

import { cache } from 'react';
import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';
import type {
  EventDetail,
  EventGoingSummary,
  EventRegistration,
  EventTicket,
  RegistrationReadiness,
  ReminderChannel,
  ViewerProfile,
} from '@/types/event';

export class ApiRequestError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
  }
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  const url = `${getMockApiBaseUrl()}${path}`;
  const response = await fetch(url, {
    ...init,
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

  if (!response.ok) {
    let message = `API request failed (${response.status}) for ${path}`;
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload.error) {
        message = payload.error;
      }
    } catch {
      // Fall back to default error message when response body is not JSON.
    }

    throw new ApiRequestError(response.status, message);
  }

  return response;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await request(path, init);

  return (await response.json()) as T;
}

export async function fetchEventCalendar(
  slug: string = DEFAULT_EVENT_SLUG,
): Promise<{ body: string; contentDisposition: string | null }> {
  const response = await request(
    `/api/events/${encodeURIComponent(slug)}/calendar.ics`,
    { headers: { Accept: 'text/calendar' } },
  );

  return {
    body: await response.text(),
    contentDisposition: response.headers.get('Content-Disposition'),
  };
}

export const fetchViewer = cache(async (): Promise<ViewerProfile> => {
  return requestJson<ViewerProfile>('/api/viewer');
});

export const fetchEventDetail = cache(
  async (slug: string = DEFAULT_EVENT_SLUG): Promise<EventDetail> => {
    return requestJson<EventDetail>(`/api/events/${encodeURIComponent(slug)}`);
  },
);

export const fetchEventTicket = cache(
  async (slug: string = DEFAULT_EVENT_SLUG): Promise<EventTicket> => {
    return requestJson<EventTicket>(
      `/api/events/${encodeURIComponent(slug)}/ticket`,
    );
  },
);

export async function toggleCommunitySubscription(
  slug: string = DEFAULT_EVENT_SLUG,
  subscribed?: boolean,
): Promise<{ communityId: string; isSubscribed: boolean }> {
  return requestJson(`/api/events/${encodeURIComponent(slug)}/subscription`, {
    method: 'POST',
    body: JSON.stringify(
      typeof subscribed === 'boolean' ? { subscribed } : {},
    ),
  });
}

export async function cancelEventRegistration(
  slug: string = DEFAULT_EVENT_SLUG,
): Promise<{
  registration: EventRegistration;
  ticket: EventTicket;
  going: EventGoingSummary;
}> {
  return requestJson(
    `/api/events/${encodeURIComponent(slug)}/registration/cancel`,
    { method: 'POST' },
  );
}

export async function restoreEventRegistration(
  slug: string = DEFAULT_EVENT_SLUG,
): Promise<{
  registration: EventRegistration;
  ticket: EventTicket;
  going: EventGoingSummary;
}> {
  return requestJson(
    `/api/events/${encodeURIComponent(slug)}/registration/restore`,
    { method: 'POST' },
  );
}

export async function updateReminderPreference(
  reminderChannel: ReminderChannel,
  slug: string = DEFAULT_EVENT_SLUG,
): Promise<{ readiness: RegistrationReadiness }> {
  return requestJson(
    `/api/events/${encodeURIComponent(slug)}/registration/reminder`,
    {
      method: 'PATCH',
      body: JSON.stringify({ reminderChannel }),
    },
  );
}

export async function inviteFriendToEvent(
  email: string,
  slug: string = DEFAULT_EVENT_SLUG,
): Promise<{ ok: true; invitedEmail: string; invitedEmails: string[] }> {
  return requestJson(`/api/events/${encodeURIComponent(slug)}/invite`, {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function sendHostMessage(
  message: string,
  slug: string = DEFAULT_EVENT_SLUG,
): Promise<{ ok: true; entry: { id: string; message: string; createdAt: string } }> {
  return requestJson(`/api/events/${encodeURIComponent(slug)}/contact-host`, {
    method: 'POST',
    body: JSON.stringify({ message }),
  });
}

export async function reportEvent(
  reason: string,
  slug: string = DEFAULT_EVENT_SLUG,
): Promise<{ ok: true; entry: { id: string; reason: string; createdAt: string } }> {
  return requestJson(`/api/events/${encodeURIComponent(slug)}/report`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}
