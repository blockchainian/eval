import { expect, openEventPage, readEvent, test } from './support/mock-api';

test.describe('Community subscription', () => {
  test('toggles the subscription and keeps it after a reload', async ({ page, request }) => {
    const initialEvent = await readEvent(request);
    const wasSubscribed = initialEvent.presentedBy.isSubscribed;
    await openEventPage(page);
    const subscribeButton = page.getByRole('button', {
      name: `Subscribe to ${initialEvent.presentedBy.name}`,
    });
    await expect(subscribeButton).toHaveAttribute('aria-pressed', String(wasSubscribed));

    await subscribeButton.click();

    await expect(subscribeButton).toHaveAttribute('aria-pressed', String(!wasSubscribed));
    await expect
      .poll(async () => {
        const event = await readEvent(request);
        return event.presentedBy.isSubscribed;
      })
      .toBe(!wasSubscribed);

    await page.reload();
    await expect(subscribeButton).toHaveAttribute('aria-pressed', String(!wasSubscribed));
  });
});

test.describe('Host and event dialogs', () => {
  const submissionFlows = [
    {
      dialogName: 'Contact the Host',
      fieldLabel: 'Message',
      submitLabel: 'Send Message',
      emptyFieldError: 'Message cannot be empty.',
      submittedText: 'Is there parking near the venue?',
      successMessage: 'Your message has been sent to the host.',
    },
    {
      dialogName: 'Report Event',
      fieldLabel: 'Reason',
      submitLabel: 'Submit Report',
      emptyFieldError: 'Reason cannot be empty.',
      submittedText: 'The venue details look incorrect.',
      successMessage: 'Thanks. Your report has been submitted.',
    },
  ];

  for (const flow of submissionFlows) {
    test(`${flow.dialogName} rejects blank text, then accepts a submission`, async ({
      page,
    }) => {
      await openEventPage(page);
      await page.getByRole('button', { name: flow.dialogName }).click();
      const submissionDialog = page.getByRole('dialog', { name: flow.dialogName });
      const textField = submissionDialog.getByLabel(flow.fieldLabel);
      const submitButton = submissionDialog.getByRole('button', { name: flow.submitLabel });

      await textField.fill('   ');
      await submitButton.click();
      await expect(submissionDialog.getByRole('alert')).toHaveText(flow.emptyFieldError);

      await textField.fill(flow.submittedText);
      await submitButton.click();
      await expect(submissionDialog.getByRole('status')).toHaveText(flow.successMessage);
    });
  }
});
