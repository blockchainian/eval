# 评审汇总：p4-event-ticket / gemini-4-neon (v3)

- **去重校准后问题数**：`0/3/7`
- **原始报告**：[astra.md](astra.md) · [fable.md](fable.md)

## High

None.

## Medium

1. The whole 644-line registration card is one 'use client' component that mixes static content with five dialogs and receives the full registration object, violating the leaf-boundary and minimal-props rules. (astra, fable)
2. Several mobile controls miss the 44x44 px target or 8px spacing rule: Featured link (32px), venue link, presenter link (36px), invite and search inputs (~42px), and the 4px gap between Contact and Report. (astra, fable)
3. The readiness footer row removes its focus outline and leaves only a 3% black background, so keyboard focus is effectively invisible. (astra, fable)

## Low

1. API-backed copy is hardcoded: the search placeholder embeds the event title and the optimistic readiness summary falls back to a literal 'Profile Complete · Reminder: …' string. (astra, fable)
2. Invite, contact and report dialogs keep useActionState in always-mounted parents, so reopening shows the previous success or validation message on a fresh form. (astra, fable)
3. The uncontrolled invite, contact and report forms are reset by React after the action returns an error state, so the user's input is lost on validation or API failure. (astra, fable)
4. SubscribeToggle discards the toggleSubscriptionAction result, so a failed update silently reverts with no error shown (the action's returned fields are also unused). (astra, fable)
5. The invite E2E test asserts only the success message and never verifies the invitation persisted in the mock API or after reload. (astra, fable)
6. schedule.displayDate (and the count inside going.summaryText) lacks tabular-nums. (astra, fable)
7. Avoidable duplication: identical nav item arrays in top-nav and mobile-nav-menu, duplicated INITIAL_FORM_STATE, a dialog header repeated eight times, and near-identical contact/report dialogs and actions. (astra, fable)
