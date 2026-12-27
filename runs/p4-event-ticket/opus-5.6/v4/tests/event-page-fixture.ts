import { test as base, expect, type Locator, type Page } from '@playwright/test';

interface EventPageFixtures {
  /** The hydrated event page in its baseline state, restored after the test. */
  eventPage: Page;
}

export const test = base.extend<EventPageFixtures>({
  eventPage: async ({ page }, provideEventPage) => {
    await restoreEventBaseline(page);
    await provideEventPage(page);
    await restoreEventBaseline(page);
  },
});

/** Reloads the event page so that assertions see only state persisted by the API. */
export async function reloadEventPage(page: Page) {
  await page.reload();
  await waitForHydration(page);
}

/**
 * Clicks a control and waits for its Server Action to respond, because optimistic UI
 * updates appear before the mutation is persisted. Next.js only responds once the
 * action has run, so there is no need to wait for the streamed body.
 */
export async function clickAndWaitForServerAction(page: Page, control: Locator) {
  const actionResponsePromise = page.waitForResponse(
    (response) => 'next-action' in response.request().headers(),
  );
  await control.click();

  await actionResponsePromise;
}

export async function updateReminderChannel(page: Page, reminderChannel: 'Email' | 'SMS') {
  await page.getByRole('button', { name: /^Get Ready for the Event/ }).click();

  const reminderDialog = page.getByRole('dialog', { name: 'Event Reminder' });
  await reminderDialog.getByRole('radio', { name: reminderChannel }).check();
  await clickAndWaitForServerAction(
    page,
    reminderDialog.getByRole('button', { name: 'Save Reminder' }),
  );

  await expect(reminderDialog).toBeHidden();
}

/** Undoes only what differs from the fixture: registered, subscribed, reminder by email. */
async function restoreEventBaseline(page: Page) {
  await page.goto('/');
  await waitForHydration(page);

  const registerAgainButton = page.getByRole('button', { name: 'Register Again' });
  if (await registerAgainButton.isVisible()) {
    await clickAndWaitForServerAction(page, registerAgainButton);
  }
  await expect(page.getByRole('region', { name: 'You’re In' })).toBeVisible();

  const subscribeButton = page.getByRole('button', { name: 'Subscribe to RubySG Meetups' });
  if ((await subscribeButton.getAttribute('aria-pressed')) === 'false') {
    await clickAndWaitForServerAction(page, subscribeButton);
  }
  await expect(subscribeButton).toHaveAttribute('aria-pressed', 'true');

  const reminderButton = page.getByRole('button', { name: /^Get Ready for the Event/ });
  const reminderButtonText = await reminderButton.innerText();
  if (!reminderButtonText.includes('Reminder: Email')) {
    await updateReminderChannel(page, 'Email');
  }
  await expect(reminderButton).toContainText('Reminder: Email');
}

/** Clicks on server-rendered buttons are lost until React attaches its props to them. */
async function waitForHydration(page: Page) {
  await page.waitForFunction(() => {
    const buttons = [...document.querySelectorAll('button')];
    return (
      buttons.length > 0 &&
      buttons.every((button) =>
        Object.keys(button).some((key) => key.startsWith('__reactProps$')),
      )
    );
  });
}
