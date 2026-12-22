import {
  expect,
  test as base,
  type APIRequestContext,
  type Locator,
  type Page,
  type Response,
} from '@playwright/test';
import type { EventDetail, EventTicket } from '@/types/event';

const MOCK_API_URL = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';

export class MockEventApi {
  constructor(private readonly request: APIRequestContext) {}

  async reset(): Promise<void> {
    await this.post('/api/reset');
  }

  async fetchEvent(): Promise<EventDetail> {
    const eventPath = await this.findEventPath();

    return this.getJson<EventDetail>(eventPath);
  }

  async fetchTicket(): Promise<EventTicket> {
    const eventPath = await this.findEventPath();

    return this.getJson<EventTicket>(`${eventPath}/ticket`);
  }

  async fetchCalendarFile(): Promise<string> {
    const eventPath = await this.findEventPath();
    const response = await this.request.get(`${MOCK_API_URL}${eventPath}/calendar.ics`);
    expect(response.ok()).toBe(true);

    return response.text();
  }

  async cancelRegistration(): Promise<void> {
    const eventPath = await this.findEventPath();
    await this.post(`${eventPath}/registration/cancel`);
  }

  async unsubscribeFromCommunity(): Promise<void> {
    const eventPath = await this.findEventPath();
    await this.post(`${eventPath}/subscription`, { subscribed: false });
  }

  private async findEventPath(): Promise<string> {
    const { events } = await this.getJson<{ events: Array<{ slug: string }> }>('/api/events');

    return `/api/events/${events[0].slug}`;
  }

  private async getJson<ResponseBody>(path: string): Promise<ResponseBody> {
    const response = await this.request.get(`${MOCK_API_URL}${path}`);
    expect(response.ok()).toBe(true);

    return (await response.json()) as ResponseBody;
  }

  private async post(path: string, requestBody?: Record<string, unknown>): Promise<void> {
    const response = await this.request.post(`${MOCK_API_URL}${path}`, { data: requestBody });
    expect(response.ok()).toBe(true);
  }
}

// Every test starts from the initial mock API state and leaves it behind.
export const test = base.extend<{ mockEventApi: MockEventApi }>({
  mockEventApi: [
    async ({ request }, provideMockEventApi) => {
      const mockEventApi = new MockEventApi(request);

      await mockEventApi.reset();
      await provideMockEventApi(mockEventApi);
      await mockEventApi.reset();
    },
    { auto: true },
  ],
});

export { expect };

export async function openEventPage(page: Page): Promise<Response | null> {
  const response = await page.goto('/');
  await waitForHydration(page);

  return response;
}

export async function reloadEventPage(page: Page): Promise<void> {
  await page.reload();
  await waitForHydration(page);
}

export function getRegistrationCard(page: Page): Locator {
  return page.getByRole('region', { name: 'Registration', exact: true });
}

export function getVisibleText(page: Page, text: string): Locator {
  return page.getByText(text, { exact: true }).filter({ visible: true }).first();
}

export async function expectFieldError(dialog: Locator, field: Locator, enteredText: string): Promise<void> {
  await expect(dialog.getByRole('alert')).toHaveText(/\S/);
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveValue(enteredText);
  await expect(dialog).toBeVisible();
}

// Clicks on server-rendered buttons are lost until React has attached to them.
async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const buttons = Array.from(document.querySelectorAll('button'));

    return (
      buttons.length > 0 &&
      buttons.every((button) => {
        return Object.keys(button).some((propertyName) => propertyName.startsWith('__reactProps$'));
      })
    );
  });
}
