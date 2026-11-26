For the deployed Vercel and PostgreSQL version, see [the current client acceptance report](CLIENT-ACCEPTANCE.md). This document describes the historical local prototype.

# Customer 360 — local bounty submission

**One Customer, One Memory, One GCC View.**

## What is delivered

A working web application and native Android/iOS Expo source for customer institutional memory: customer and stakeholder masters, meetings, structured feedback, automatic assigned actions, customer briefs, analytics, search, reminders, role-scoped collaboration and private evidence storage.

This submission is local only. It contains no hosted deployment, production customer data, cloud credentials, database snapshots or device keys.

## Run the reviewer demo

Requirements: Node.js 22.13 or newer; npm; internet access for the initial dependency installation.

```powershell
npm run install:ci
npm run demo
```

Open **http://127.0.0.1:5175/**. Enter the email and password from `.sites-runtime/local-login.json` on the PC running the demo. After signing in, the reviewer can open Administration and create a separate mobile device key. The runner builds the application, initializes a fresh local database when needed, and runs reminder checks every five minutes. Existing complete databases are preserved. Do not run the development server simultaneously against the same local SQLite state.

The first workspace is empty. Create your own fictional records, or use the explicit fictional sample-data import in Administration. Sample import is repeatable without duplication.

For source development, stop the demo runner and use `npm run dev` on port 5173.

## Suggested demonstration (10 minutes)

1. Create a customer with business function, location and relationship owner. Add a primary and additional stakeholder with designation, function, location, criticality and GCC interaction history.
2. Record a completed review with GCC/customer participants and a discussion summary. Open its linked feedback capture.
3. Enter appreciation, concerns, suggestions and expectations. Tag concern, improvement and appreciation themes. Select **Requires an assigned action**, specify an active owner and a due date, and save.
4. Confirm the linked action appears automatically. Edit the feedback and confirm it does not create another action. Update action progress, attach PDF/PNG/JPEG evidence, and close with remarks and customer confirmation when required.
5. Open the customer brief: recent feedback/meetings, open and delayed commitments, concerns, appreciations, sentiment history and customer-specific acknowledgement points.
6. Add another feedback entry with the same concern theme. View repeated concerns, improvement/appreciation themes, function/category breakdowns, participant-based leader connects and action age measured from creation.
7. Search by customer/business unit, stakeholder, GCC leader, function, date, sentiment, status, issue category and keyword.
8. Record a past scheduled meeting without feedback. Confirm the missing-feedback reminder appears; save linked feedback and confirm the alert clears.
9. In Administration, review membership roles, restricted feedback grants, device-key management and the background reminder status. Multi-user authorization is exercised by the automated role suite.
10. Connect the native app with a device key, capture feedback, review a customer, update an action, attach evidence and enable local device reminders.

## Requirement coverage

| Requirement | Implementation |
|---|---|
| Customer / stakeholder master | Primary/additional stakeholder metadata, criticality and recorded GCC connects; customer relationship ownership |
| Meeting / feedback capture | Meeting types (formal review, informal connect, visit, escalation, governance, transformation and more), dates, participants, summary; structured appreciation, concerns, suggestions, expectations and immediate action; four sentiment levels |
| Action tracking | Atomic automatic action creation for flagged feedback, active owner, due date, status, priority, progress, closure remarks, evidence and confirmation |
| Customer brief | Latest five interactions, deduplicated linked meeting/feedback, open/overdue actions, concerns, appreciation, sentiment and acknowledgement points |
| Analytics | Saved-record charts, customer/function/category views, repeated tagged concerns, improvement/appreciation themes, meeting-participant connects, creation-based open-action ageing |
| Search | Permission-filtered server pagination with customer, stakeholder, leader, function, keyword, dates, status, sentiment and category |
| Notifications | Persistent in-app events and local background checks; upcoming/past meetings, due/overdue commitments, critical feedback, escalations and confirmation |
| Access control | Admin, CEO, function head, relationship owner and action owner; explicit sensitive-record grants; server enforcement on search and evidence |
| Mobile | Native Expo app, customer brief/history, quick capture with in-app voice-to-text (mic button) and keyboard dictation, camera / photo library / document evidence, action updates and opt-in local notifications; responsive web |
| AI | Optional future phase; no AI capability is falsely presented as implemented |

## Automated evidence

Verified locally on **2 November 2026**:

- Seven unit tests: permission scopes, sensitive access, action confirmation, input validation, saved-data analytics, meeting-aware briefs/connects/ageing and past-scheduled reminders.
- Full workflow integration: customer → meeting → feedback → action → closure, escalation, stale-write rejection, notification preferences and private attachment upload/download.
- Submission acceptance integration: structured stakeholder/feedback persistence, automatic action creation, invalid-owner rollback, no duplicate action on edit, missing-feedback reconciliation and advanced search.
- Role integration: shared invitations, assigned-action limitations, function scopes, restricted search, protected membership administration.
- Import integration: readback, idempotency, reminders and disabled-member denial.
- Device/job integration: hashed bearer keys, no delegated minting, revocation, relational backfill and browser-independent reminders.
- Root TypeScript and web build; native TypeScript and Expo lint; Android bundle export.
- Fresh database creation through all five migrations and repeat setup without replaying SQL.

Run unit checks with `npm test` and `npm run typecheck`. With the local demo running, check the sign-in screen, invalid password rejection, authenticated identity and revocation of the session after logout.

```powershell
$env:TEST_BASE='http://127.0.0.1:5175'
node tests/auth.integration.mjs
```

The workflow suites write fictional records. From the project folder, open a separate PowerShell terminal and start a local test worker with its own database.

```powershell
$env:CUSTOMER360_STATE='.wrangler/test-state'
npm run setup:local
$env:CUSTOMER360_TEST_IDENTITIES='1'
npm run worker:local
```

In the terminal you used for the sign-in check, run these commands in order. The role suite prepares the users and records for the import and device suites.

```powershell
$env:TEST_BASE='http://127.0.0.1:5176'
node tests/api.integration.mjs
node tests/submission.integration.mjs
node tests/roles.integration.mjs
node tests/import.integration.mjs
node tests/devices-jobs.integration.mjs
```

After the tests finish, stop the test worker with Ctrl+C and close that terminal.

## Explicit limits

- A local Chrome walkthrough verified rejection of a wrong password, login with the reviewer credentials, access to Administration and the mobile key form, logout, and denial of private workspace access after using the browser Back button. The full visual and accessibility walkthrough remains a reviewer check.
- No physical device or configured Android emulator was available for interaction testing. Native runtime, in-app voice input, camera capture and OS-notification behavior require device acceptance testing.
- In-app/background reminders work locally. Real email and remote push delivery require provider credentials, opted-in recipients and provider testing; no external messages were sent. Native due-date reminders are local OS notifications, refreshed when explicitly enabled.
- No iOS binary or app-store submission is included. iOS packaging requires macOS or an approved build service.
- The demo sign-in is not enterprise authentication. Keep the demo on loopback. Production hosting/authentication, load testing, backup operations and independent security review are outside this local submission.
- Business outcomes such as satisfaction improvement and 100% meeting capture require an organizational pilot; software tests cannot establish them.

See `mobile/README.md` for native setup and build instructions. See `ARCHITECTURE.md` for storage and access-control details.
