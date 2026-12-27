import { expect, type Page } from '@playwright/test';
import {
  clickAndWaitForServerAction,
  reloadEventPage,
  test,
  updateReminderChannel,
} from './event-page-fixture';

const EVENT_TITLE = 'Ruby SG November Meetup';
const ATTENDEE_NAME = 'Alex Smith';
const ATTENDEE_EMAIL = 'alexsmith.mobbin+1@gmail.com';

test.describe('Initial render', () => {
  test('shows the event title, schedule and venue', async ({ eventPage }) => {
    const main = eventPage.getByRole('main');

    await expect(main.getByRole('heading', { level: 1, name: EVENT_TITLE })).toBeVisible();
    await expect(main.getByText('Wednesday, November 13')).toBeVisible();
    await expect(main.getByText('6:30 PM - 8:30 PM GMT+8')).toBeVisible();
    await expect(main.getByRole('link', { name: /^ARC 380/ })).toBeVisible();
  });

  test('shows the community, hosts and attendee count', async ({ eventPage }) => {
    const main = eventPage.getByRole('main');

    await expect(main.getByText('RubySG Meetups', { exact: true })).toBeVisible();
    await expect(main.getByText('Ted Johansson', { exact: true })).toBeVisible();
    await expect(main.getByText('Onur Ozer', { exact: true })).toBeVisible();
    await expect(main.getByText(/\b37 Going\b/i)).toBeVisible();
    await expect(main.getByText('Elisha Tan, Ryan Teo and 35 others')).toBeVisible();
  });

  test('shows the confirmed registration', async ({ eventPage }) => {
    const registrationCard = eventPage.getByRole('region', { name: 'You’re In' });

    await expect(registrationCard).toContainText(
      `A confirmation email has been sent to ${ATTENDEE_EMAIL}.`,
    );
  });
});

test.describe('Ticket and calendar', () => {
  test('opens the ticket QR code and closes it with Escape', async ({ eventPage }) => {
    await eventPage.getByRole('button', { name: 'Show ticket QR code' }).click();

    const ticketDialog = eventPage.getByRole('dialog', { name: EVENT_TITLE });
    const qrCodeImage = ticketDialog.getByRole('img', {
      name: `Ticket QR code for ${ATTENDEE_NAME}`,
    });
    await expect(qrCodeImage).toBeVisible();
    await expect(qrCodeImage).not.toHaveJSProperty('naturalWidth', 0);
    await expect(ticketDialog.getByRole('term')).toHaveText(['Name', 'Email']);
    await expect(ticketDialog.getByRole('definition')).toHaveText([
      ATTENDEE_NAME,
      ATTENDEE_EMAIL,
    ]);

    await eventPage.keyboard.press('Escape');

    await expect(ticketDialog).toBeHidden();
  });

  test('serves the event as a calendar download', async ({ eventPage }) => {
    const calendarLink = eventPage.getByRole('link', { name: 'Add to Calendar' });
    await expect(calendarLink).toHaveAttribute('href', '/api/calendar');

    const calendarResponse = await eventPage.request.get('/api/calendar');
    const calendarHeaders = calendarResponse.headers();
    const calendarText = await calendarResponse.text();

    expect(calendarResponse.status()).toBe(200);
    expect(calendarHeaders['content-type']).toContain('text/calendar');
    expect(calendarHeaders['content-disposition']).toContain('attachment');
    expect(calendarText).toMatch(/^BEGIN:VCALENDAR\r\n/);
    expect(calendarText).toContain(`SUMMARY:${EVENT_TITLE}\r\n`);
    expect(calendarText.trimEnd()).toMatch(/END:VCALENDAR$/);
  });
});

test.describe('Subscription', () => {
  test('persists unsubscribing from the community', async ({ eventPage }) => {
    const subscribeButton = eventPage.getByRole('button', {
      name: 'Subscribe to RubySG Meetups',
    });

    await clickAndWaitForServerAction(eventPage, subscribeButton);
    await expect(subscribeButton).toHaveAttribute('aria-pressed', 'false');

    await reloadEventPage(eventPage);
    await expect(subscribeButton).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('Reminder', () => {
  test('persists the chosen reminder channel', async ({ eventPage }) => {
    const reminderButton = eventPage.getByRole('button', { name: /^Get Ready for the Event/ });

    await updateReminderChannel(eventPage, 'SMS');
    await expect(reminderButton).toContainText('Reminder: SMS');

    await reloadEventPage(eventPage);
    await expect(reminderButton).toContainText('Reminder: SMS');
  });
});

test.describe('Registration', () => {
  test('stays registered when the cancellation is not confirmed', async ({ eventPage }) => {
    await eventPage.getByRole('button', { name: 'canceling your registration' }).click();

    const cancellationDialog = getCancellationDialog(eventPage);
    await cancellationDialog.getByRole('button', { name: 'Keep Registration' }).click();
    await expect(cancellationDialog).toBeHidden();

    await reloadEventPage(eventPage);
    await expect(eventPage.getByRole('region', { name: 'You’re In' })).toBeVisible();
  });

  test('persists cancelling and registering again', async ({ eventPage }) => {
    const goingCard = eventPage.getByRole('region', { name: 'You’re In' });
    const cancelledCard = eventPage.getByRole('region', { name: 'You’re Not Going' });

    // Cancel
    await eventPage.getByRole('button', { name: 'canceling your registration' }).click();
    const cancellationDialog = getCancellationDialog(eventPage);
    await clickAndWaitForServerAction(
      eventPage,
      cancellationDialog.getByRole('button', { name: 'Cancel Registration' }),
    );
    await expect(cancelledCard).toBeVisible();

    await reloadEventPage(eventPage);
    await expect(cancelledCard).toBeVisible();
    await expect(eventPage.getByText(/\b36 Going\b/i)).toBeVisible();

    // Register again
    await clickAndWaitForServerAction(
      eventPage,
      cancelledCard.getByRole('button', { name: 'Register Again' }),
    );
    await expect(goingCard).toBeVisible();

    await reloadEventPage(eventPage);
    await expect(goingCard).toBeVisible();
    await expect(eventPage.getByText(/\b37 Going\b/i)).toBeVisible();
  });
});

test.describe('Event forms', () => {
  test('persists an invited friend', async ({ eventPage }) => {
    const friendEmail = 'friend@example.com';
    const inviteButton = eventPage.getByRole('button', { name: 'Invite a Friend' });
    const inviteDialog = eventPage.getByRole('dialog', { name: 'Invite a Friend' });

    await inviteButton.click();
    await inviteDialog.getByRole('textbox', { name: 'Email address' }).fill(friendEmail);
    await inviteDialog.getByRole('button', { name: 'Send Invite' }).click();
    await expect(inviteDialog.getByRole('status')).toHaveText('Your invitation has been sent.');

    await reloadEventPage(eventPage);
    await inviteButton.click();
    await expect(inviteDialog.getByText('Already invited')).toBeVisible();
    await expect(inviteDialog.getByText(friendEmail)).toBeVisible();
  });

  const messageForms = [
    {
      dialogName: 'Contact the Host',
      fieldName: 'Message',
      submitName: 'Send Message',
      messageText: 'Is there parking near the venue?',
      successMessage: 'Your message has been sent to the host.',
    },
    {
      dialogName: 'Report Event',
      fieldName: 'Reason',
      submitName: 'Submit Report',
      messageText: 'The venue address looks wrong.',
      successMessage: 'Thanks, your report has been submitted.',
    },
  ];

  for (const messageForm of messageForms) {
    test(`${messageForm.dialogName} confirms a submission`, async ({ eventPage }) => {
      await eventPage.getByRole('button', { name: messageForm.dialogName }).click();

      const formDialog = eventPage.getByRole('dialog', { name: messageForm.dialogName });
      await formDialog
        .getByRole('textbox', { name: messageForm.fieldName })
        .fill(messageForm.messageText);
      await formDialog.getByRole('button', { name: messageForm.submitName }).click();

      await expect(formDialog.getByRole('status')).toHaveText(messageForm.successMessage);
    });
  }

  const invalidSubmissions = [
    {
      dialogName: 'Invite a Friend',
      fieldName: 'Email address',
      submitName: 'Send Invite',
      invalidText: 'not-an-email',
      errorMessage: 'Please provide a valid email address.',
    },
    {
      dialogName: 'Contact the Host',
      fieldName: 'Message',
      submitName: 'Send Message',
      invalidText: '',
      errorMessage: 'Message cannot be empty.',
    },
    {
      dialogName: 'Report Event',
      fieldName: 'Reason',
      submitName: 'Submit Report',
      invalidText: '',
      errorMessage: 'Reason cannot be empty.',
    },
  ];

  for (const invalidSubmission of invalidSubmissions) {
    test(`${invalidSubmission.dialogName} rejects invalid input`, async ({ eventPage }) => {
      await eventPage.getByRole('button', { name: invalidSubmission.dialogName }).click();

      const formDialog = eventPage.getByRole('dialog', { name: invalidSubmission.dialogName });
      await formDialog
        .getByRole('textbox', { name: invalidSubmission.fieldName })
        .fill(invalidSubmission.invalidText);
      await formDialog.getByRole('button', { name: invalidSubmission.submitName }).click();

      await expect(formDialog.getByRole('alert')).toHaveText(invalidSubmission.errorMessage);
    });
  }
});

test.describe('Responsive layout', () => {
  const viewports = [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'tablet', width: 834, height: 1194 },
    { name: 'mobile', width: 390, height: 844 },
  ];

  for (const { name, width, height } of viewports) {
    test.describe(`${name} viewport`, () => {
      test.use({ viewport: { width, height } });

      test('has no horizontal overflow', async ({ eventPage }) => {
        const overflowWidth = await eventPage.evaluate(() => {
          const { scrollWidth, clientWidth } = document.documentElement;
          return scrollWidth - clientWidth;
        });

        expect(overflowWidth).toBeLessThanOrEqual(0);
      });
    });
  }

  test.describe('mobile controls', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('collapses the primary navigation into a menu', async ({ eventPage }) => {
      await expect(eventPage.getByRole('navigation', { name: 'Primary' })).toBeHidden();

      await eventPage.getByRole('button', { name: /menu/i }).click();

      const menuItems = eventPage.getByRole('menuitem');
      for (const itemName of ['Events', 'Calendars', 'Discover']) {
        await expect(menuItems.filter({ hasText: itemName })).toBeVisible();
      }

      await eventPage.keyboard.press('Escape');

      await expect(menuItems).toHaveCount(0);
    });

    test('gives every control a tap target of at least 44x44', async ({ eventPage }) => {
      const undersizedControls = await eventPage.evaluate(() => {
        const minTapTargetSize = 44;
        const controls = [...document.querySelectorAll('a[href], button, input, textarea')];

        return controls
          // WCAG 2.5.8 exempts targets that sit inline in a sentence.
          .filter((control) => control.checkVisibility() && !control.closest('p'))
          .map((control) => {
            const { width, height } = control.getBoundingClientRect();
            const controlName = control.getAttribute('aria-label') ?? control.textContent;
            return { controlName, width: Math.round(width), height: Math.round(height) };
          })
          .filter(({ width, height }) => width < minTapTargetSize || height < minTapTargetSize);
      });

      expect(undersizedControls).toEqual([]);
    });
  });
});

/** The confirmation may use either modal dialog role. */
function getCancellationDialog(page: Page) {
  const dialogName = 'Cancel registration?';
  return page
    .getByRole('alertdialog', { name: dialogName })
    .or(page.getByRole('dialog', { name: dialogName }));
}
