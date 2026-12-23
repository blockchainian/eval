import { expect, expectFieldError, openEventPage, reloadEventPage, test } from './support/event-page';

const blankEntries = [
  { description: 'an empty', enteredText: '' },
  { description: 'a whitespace-only', enteredText: '   ' },
];

test.describe('Community subscription', () => {
  test('unsubscribes from the community', async ({ page, mockEventApi }) => {
    const { presentedBy: community } = await mockEventApi.fetchEvent();
    await openEventPage(page);
    const subscriptionToggle = page.getByRole('button', { name: `Subscribe to ${community.name}`, exact: true });
    await expect(subscriptionToggle).toHaveAttribute('aria-pressed', 'true');

    await subscriptionToggle.click();

    await expect(subscriptionToggle).toHaveAttribute('aria-pressed', 'false');
    await expect
      .poll(async () => {
        const updatedEvent = await mockEventApi.fetchEvent();
        return updatedEvent.presentedBy.isSubscribed;
      })
      .toBe(false);

    await reloadEventPage(page);
    await expect(subscriptionToggle).toHaveAttribute('aria-pressed', 'false');
  });

  test('subscribes to the community', async ({ page, mockEventApi }) => {
    const { presentedBy: community } = await mockEventApi.fetchEvent();
    await mockEventApi.unsubscribeFromCommunity();
    await openEventPage(page);
    const subscriptionToggle = page.getByRole('button', { name: `Subscribe to ${community.name}`, exact: true });
    await expect(subscriptionToggle).toHaveAttribute('aria-pressed', 'false');

    await subscriptionToggle.click();

    await expect(subscriptionToggle).toHaveAttribute('aria-pressed', 'true');
    await expect
      .poll(async () => {
        const updatedEvent = await mockEventApi.fetchEvent();
        return updatedEvent.presentedBy.isSubscribed;
      })
      .toBe(true);

    await reloadEventPage(page);
    await expect(subscriptionToggle).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('Host contact', () => {
  test('sends a message to the host', async ({ page }) => {
    await openEventPage(page);
    const contactDialog = page.getByRole('dialog', { name: 'Contact the Host', exact: true });

    await page.getByRole('button', { name: 'Contact the Host', exact: true }).click();
    await contactDialog.getByRole('textbox', { name: 'Message', exact: true }).fill('Is there parking nearby?');
    await contactDialog.getByRole('button', { name: 'Send Message', exact: true }).click();

    await expect(contactDialog.getByRole('status')).toContainText('Message sent');
  });

  for (const { description, enteredText } of blankEntries) {
    test(`rejects ${description} message`, async ({ page }) => {
      await openEventPage(page);
      const contactDialog = page.getByRole('dialog', { name: 'Contact the Host', exact: true });
      const messageField = contactDialog.getByRole('textbox', { name: 'Message', exact: true });

      await page.getByRole('button', { name: 'Contact the Host', exact: true }).click();
      await messageField.fill(enteredText);
      await contactDialog.getByRole('button', { name: 'Send Message', exact: true }).click();

      await expectFieldError(contactDialog, messageField, enteredText);
    });
  }
});

test.describe('Event report', () => {
  test('submits a report', async ({ page }) => {
    await openEventPage(page);
    const reportDialog = page.getByRole('dialog', { name: 'Report Event', exact: true });

    await page.getByRole('button', { name: 'Report Event', exact: true }).click();
    await reportDialog.getByRole('textbox', { name: 'Reason', exact: true }).fill('The venue address is wrong.');
    await reportDialog.getByRole('button', { name: 'Submit Report', exact: true }).click();

    await expect(reportDialog.getByRole('status')).toContainText('Report submitted');
  });

  for (const { description, enteredText } of blankEntries) {
    test(`rejects ${description} reason`, async ({ page }) => {
      await openEventPage(page);
      const reportDialog = page.getByRole('dialog', { name: 'Report Event', exact: true });
      const reasonField = reportDialog.getByRole('textbox', { name: 'Reason', exact: true });

      await page.getByRole('button', { name: 'Report Event', exact: true }).click();
      await reasonField.fill(enteredText);
      await reportDialog.getByRole('button', { name: 'Submit Report', exact: true }).click();

      await expectFieldError(reportDialog, reasonField, enteredText);
    });
  }
});
