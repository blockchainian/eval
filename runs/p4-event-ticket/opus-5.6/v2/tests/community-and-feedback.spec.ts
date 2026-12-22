import { expect, openEventPage, reloadEventPage, test } from './support/fixtures';

test.describe('Community subscription', () => {
  test('toggles the subscription and keeps it after a reload', async ({
    page,
    mockApi,
    initialEvent,
  }) => {
    const { name: communityName } = initialEvent.presentedBy;
    const subscribedButton = page.getByRole('button', { name: `Subscribed to ${communityName}` });
    const subscribeButton = page.getByRole('button', { name: `Subscribe to ${communityName}` });
    const readSubscription = async () => (await mockApi.fetchEvent()).presentedBy.isSubscribed;

    await openEventPage(page);
    await expect(subscribedButton).toHaveAttribute('aria-pressed', 'true');

    // Unsubscribe
    await subscribedButton.click();
    await expect(subscribeButton).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(readSubscription).toBe(false);

    await reloadEventPage(page);
    await expect(subscribeButton).toHaveAttribute('aria-pressed', 'false');

    // Subscribe again
    await subscribeButton.click();
    await expect(subscribedButton).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(readSubscription).toBe(true);
  });
});

test.describe('Event feedback', () => {
  const feedbackForms = [
    {
      dialogName: 'Contact the Host',
      fieldName: 'Message',
      submitName: 'Send Message',
      validText: 'Is there parking near the venue?',
      errorMessage: 'Please enter a message.',
      successMessage: 'Your message has been sent to the host.',
    },
    {
      dialogName: 'Report Event',
      fieldName: 'Reason',
      submitName: 'Submit Report',
      validText: 'The venue address is wrong.',
      errorMessage: 'Please enter a reason.',
      successMessage: 'Your report has been submitted.',
    },
  ];

  for (const form of feedbackForms) {
    test(`${form.dialogName} rejects blank text and accepts a valid submission`, async ({
      page,
    }) => {
      const feedbackDialog = page.getByRole('dialog', { name: form.dialogName });
      const textField = feedbackDialog.getByRole('textbox', { name: form.fieldName });
      const submitButton = feedbackDialog.getByRole('button', { name: form.submitName });

      await openEventPage(page);
      await page.getByRole('button', { name: form.dialogName }).click();

      // Blank input
      await textField.fill('   ');
      await submitButton.click();
      await expect(feedbackDialog.getByRole('alert')).toHaveText(form.errorMessage);

      // Valid input
      await textField.fill(form.validText);
      await submitButton.click();
      await expect(feedbackDialog.getByRole('status')).toHaveText(form.successMessage);
    });
  }
});
