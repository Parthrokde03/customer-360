# Customer 360° project and UI handoff

**Audience:** The next agent maintaining the Welspun GCC Customer 360 project.  
**Production:** https://customer-360-theta.vercel.app/  
**Reviewed:** 25 November 2026. Start with this guide and CLIENT-ACCEPTANCE.md. Some older submission documents describe the original Cloudflare prototype.

## What the client needs

GCC leaders meet stakeholders at different times. A customer may tell one leader about a service issue, then repeat it to another leader months later because the first conversation and its commitments lived in personal notes. Customer 360 gives authorized colleagues a common account history. Its central job is to help the next leader answer three questions before a meeting. What did the customer tell us? What did we promise? What still needs attention?

The client requested a web platform and a mobile app. There are two interfaces backed by the same production API: a responsive Next.js web workspace and a separately installable Expo/React Native Android companion. A phone browser opens the web workspace. Installing the APK opens the native companion, which has a different navigation and login flow.

## A walkthrough to give a new teammate

1. Sign in on the web and open **Customer 360°**. Select a customer, or create one with its business function, GCC relationship owner and stakeholder details.
2. Under **Meetings & Interactions**, record a service review. Capture the date, meeting type, GCC and customer participants, and discussion summary.
3. Capture feedback against the customer and meeting. For example, a stakeholder asks for earlier delivery updates. Record the concern, sentiment and expectation. If follow-up is needed, select **Requires an assigned action**, choose an active owner, enter the commitment and set a due date.
4. Open **Action Tracker**. The linked action should already exist. The owner records progress, attaches evidence when appropriate and supplies closure remarks. If confirmation is required, record customer confirmation before closing.
5. Before the following meeting, open **Customer Briefs** and choose that account. The next leader can see the earlier conversation alongside the outstanding or closed commitment. This is the main product demonstration.
6. Use **Analytics & Insights** for cross-account patterns and **Search** to retrieve individual records. Use clearly labeled fictional accounts for demonstrations. Production already contains labeled QA records.

## How to understand the web UI

The desktop shell has a left navigation, a top bar with workspace context, search and account actions, and a main content area. The initial authenticated page is Overview. Most modules switch within the same workspace using React state. Opening an account selects a customer and a profile tab; opening a capture or edit form displays a modal. Start in app/workspace.tsx when tracing a click that changes the screen without changing the URL.

| Screen | What users see and do |
|---|---|
| Overview | A relationship dashboard with headline counts, sentiment, commitments and a prominent Capture Feedback action. It gives the leader a starting point after login. |
| Customer 360° | Browse accounts in table or card view, filter them and open a profile. Profile tabs are Overview, Timeline, Feedback, Actions, Stakeholders, Analytics and Brief. A profile scopes work to one customer. |
| Meetings & Interactions | Review or schedule meetings. Meeting rows show date, customer, participants and status. A completed meeting can start linked feedback capture; the Brief control opens its customer context. |
| Feedback Hub | Review customer feedback and open a record to see or edit its details. Feedback distinguishes appreciation, concerns, suggestions, expectations and immediate action. A necessary follow-up can become an assigned action. |
| Action Tracker | Search and filter commitments. List and Board are two views of the same records. Each action includes its title, customer, owner, priority, due date and status. Overdue actions expose escalation. |
| Escalations | Review issues that require management attention, their severity, assignment and resolution progress. Preserve the link to the originating action or feedback where present. |
| Customer Briefs | Choose a customer to prepare for a meeting. Its brief combines recent interactions, sentiment, appreciation, concerns, open or delayed actions and points to acknowledge. |
| Analytics & Insights | Compare feedback and sentiment across customers and functions. Review action status and ageing, recurring concern tags, appreciation and improvement themes, and leader participation. |
| Calendar | Shows meetings in their scheduling context and shares the meeting controls. Check both Calendar and Meetings after changing a meeting row. |
| Notifications | Review due or overdue commitments, upcoming meetings, missing post-meeting feedback, critical feedback and pending closure confirmation. Visibility follows the signed-in member. |
| Administration | Manage memberships, invitations, notification preferences and mobile device keys as permitted. New colleagues need a provisioned web account and an invitation to the intended workspace. |
| Search | Find records by keyword, account, stakeholder, function, leader, date range, status, sentiment or category. Visibility restrictions apply before pagination and result counts. |

### Mobile web layout

Phone navigation uses **Home, Customers, Capture, Actions and More**. More opens the rest of the workspace. The green Capture control is a shortcut into feedback entry. Narrow forms use the available screen height. Tables or tab strips may scroll inside their own container. A whole page that pans sideways, a title that disappears behind badges, or an off-screen submit button is a defect.

The design uses light backgrounds, teal primary controls, restrained status colors, Manrope headings and DM Sans body text. Preserve text labels alongside status colors. Narrow layouts need special attention when a customer name, action title or user email is long. The production layout audit covered 320, 393, 430 and 768 CSS pixels, all twelve signed-in modules, the seven profile tabs, five entry forms and the action board. This was Chrome emulation. For changes, repeat the check using populated records and the More menu. A clean Overview screenshot alone misses many of the original failures.

### Native Android app

The native app prioritizes work during a visit. Its navigation is **Home, Customers, Capture, Actions and Alerts**. From the web workspace, open Administration and create a device key. On Android, connect to the production API using that key. Device access inherits the user’s role and can be revoked. The device stores the credential in SecureStore.

Mobile capture supports typed notes, voice-to-text, photos and documents. Leaders can review customer history, update actions and enable local due-date reminders. The APK defaults to the live service. These features are in the rebuilt APK; microphone, camera, picker and OS reminder behavior still require hands-on acceptance on a physical phone.

## Architecture and permissions

- **Web and deployment.** The Next.js App Router application runs on Vercel. vercel.json specifies the production build, Singapore function region and daily reminder endpoint. Deployment has been performed directly with the Vercel CLI. Automatic deployments from GitHub were not established in the recorded handoff.
- **Database.** Both clients use Neon PostgreSQL through the server API. db/index.ts provides Drizzle over Neon HTTP. lib/pg-runtime.ts also executes parameterized PostgreSQL statements and transactions. Historical D1, SQLite and R2 names remain in parts of the repository. In production, attachment bytes are stored in PostgreSQL file_contents with access-controlled metadata.
- **Records.** Customer, meeting, feedback, action and escalation are linked record kinds. Writes maintain record history/audit and relational projections. Flagged feedback creates its action in the same transaction. Editing feedback should not duplicate the action. Updates carry a version so a stale form cannot silently overwrite newer work.
- **Authentication.** Web login validates a provisioned account and sets an HTTP-only session cookie. PostgreSQL holds the session digest and expiry. Logout revokes the server session. The native client uses a revocable bearer device key. Keep passwords, session cookies, device keys and database URLs out of messages, screenshots, source control and submission archives.
- **Authorization.** Admins manage the workspace. CEO/GCC leadership has broad visibility. Function heads see their functions and explicitly assigned customers. Relationship owners see their accounts. Action owners can update assigned work within limits. Explicit sensitive-record restrictions also apply to privileged roles. Enforce the same scope in search, evidence downloads and notifications as in record views.
- **Reminders.** Production cron is configured for 03:00 UTC daily. In-app reminders and the reminder job have been exercised. Actual scheduled execution and receipt from external email or remote push providers require separate evidence.

## Where to make changes

| Change | Start here |
|---|---|
| Login screen, account/session behavior | app/page.tsx, app/chatgpt-auth.ts, app/signin-with-chatgpt/route.ts, app/signout-with-chatgpt/route.ts |
| Web navigation, profile tabs, lists, forms | app/workspace.tsx, components/feedback-fields.tsx |
| Breakpoints, cards, mobile menus, modals | app/globals.css. Inspect the final applicable media rules because later rules can override earlier ones. |
| Account invitations and device pairing | components/workspace-access.tsx, components/device-access.tsx, app/api/workspace, app/api/devices |
| Record persistence, concurrency and validation | app/api/records/route.ts, lib/record-validation.ts, lib/domain-storage.ts |
| Visibility, briefs, analytics and search | lib/policy.ts, lib/server-workspace.ts, lib/relationship-insights.ts, app/api/search/route.ts |
| Evidence, reminders and background jobs | app/api/files, app/api/notifications, app/api/reminder-cron, lib/reminders.ts, lib/reminder-job.ts |
| PostgreSQL schema and provisioning | db/postgres-schema.ts, drizzle-postgres/, scripts/provision-postgres.mjs, scripts/create-web-account.mjs |
| Android UI, routing and build | mobile/App.tsx, mobile/src/app/, mobile/app.json, mobile/scripts/build-android.ps1. Read mobile/AGENTS.md before touching native APIs. |

## Running and verifying changes

Use a separate development PostgreSQL database. Create the ignored .sites-runtime directory, configure DATABASE_URL for that database, run the provisioning script and start native Next.js with npx next dev. The older npm run demo workflow targets the historical Cloudflare runner. Production uses the build command in vercel.json. Confirm the target database before running migrations or acceptance suites that create records.

Run npm test and npm run typecheck for web changes. For mobile changes run npm --prefix mobile run typecheck and npm --prefix mobile run lint, then rebuild the APK when native code, permissions or bundled JavaScript change. Some integration scripts assume the older loopback fixture and its credentials. Check the target and sign-in method before reusing them.

For a release, verify wrong password, successful login, reload, logout and browser Back. Exercise a complete meeting-to-feedback-to-action flow, including evidence, required confirmation, stale edits and denied access from another role. Check mobile widths and one real Android device. Record exactly which behaviors were tested locally, on production, in browser emulation and on hardware.

## Current handoff status

Production checks covered login/logout, persisted linked feedback and actions, closure, attachments, search, six alert conditions, all five roles, disabled membership and device revocation. The latest web deployment also fixed cross-module mobile overflow. The rebuilt Android APK and source archive are under outputs/submission. The archive predates the last responsive web fixes; use the current checkout for the latest CSS and regenerate the package before distributing it.

For remaining acceptance criteria and operator onboarding, read CLIENT-ACCEPTANCE.md. Physical-phone acceptance, first-time usability, confirmation of scheduled and external notification delivery, and client business outcomes are still open. AI-generated summaries, inferred sentiment and suggested actions were proposed future enhancements in the client brief.
