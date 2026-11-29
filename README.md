# Customer 360 — Welspun GCC

[![Live demo](https://img.shields.io/badge/Live_demo-Vercel-000?logo=vercel&logoColor=white&style=for-the-badge)](https://customer-360-theta.vercel.app)

**One Customer, One Memory, One GCC View.**

Customer 360 keeps customer details, meeting discussions, feedback and follow-up commitments in one place, so every leader walks into a customer meeting knowing what was said before and what was promised.

**Live app:** [customer-360-theta.vercel.app](https://customer-360-theta.vercel.app)  
**Android app:** native companion app (APK provided with the submission; source in [`mobile/`](mobile))

---

## Features

- **Pre-meeting brief dashboard** with an AI executive summary of past interactions, sentiment and open commitments
- **Customers and stakeholders**: one profile per customer with its full interaction history
- **Interactions and feedback**: record meetings, discussion points (with who raised them), feedback and sentiment
- **Action tracking**: feedback that needs follow-up becomes an action with an owner, deadline, priority, progress updates, evidence (PDF/image) and closure with customer confirmation
- **Alerts and reminders**: overdue and upcoming actions, escalations, in-app and device reminders
- **Role-based access**: Admin, CEO / GCC leadership, Function head, Relationship owner and Action owner, with extra restrictions on sensitive records
- **Mobile companion**: customer brief, quick feedback with dictation, action progress and closure, evidence upload, alerts

## How it works

1. An admin creates access for the team.
2. An authorized user records the customer and its stakeholders.
3. Before a meeting, the leader reviews the customer brief and outstanding commitments.
4. After the meeting, the leader records feedback and sentiment.
5. Follow-ups become actions with an owner and a deadline.
6. The owner updates progress, attaches evidence and closes the action.
7. Leadership reviews alerts, trends, escalations and overdue work.
8. The next meeting starts with all of that history.

## Tech stack

| Layer | Technology |
| --- | --- |
| Web app | Next.js 16 (App Router), React 19, Tailwind CSS, shadcn/ui |
| Data | Neon PostgreSQL with Drizzle ORM |
| AI | Vercel AI SDK (executive summary) |
| Hosting | Vercel |
| Mobile | Expo / React Native (Android) |

## Try it

1. Open https://customer-360-theta.vercel.app.
2. Sign in with the reviewer credentials supplied with the submission. Credentials are deliberately not published in this repository.
3. To use Android, install the APK and sign in with the same account.

The step-by-step test plan is in [CLIENT-PROJECT-FLOW-AND-TESTING.md](CLIENT-PROJECT-FLOW-AND-TESTING.md).

## Run locally

Requires Node.js 22.13+ and npm. Use a separate development database. Never point local development at production.

```bash
npm ci
# create .env.local with the variables below
node scripts/provision-postgres.mjs
npm run dev
```

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Pooled PostgreSQL connection string |
| `DATABASE_URL_UNPOOLED` | For migrations | Direct PostgreSQL connection |
| `APP_URL` | Yes | Public base URL of the app |
| `CRON_SECRET` | For reminders | Protects the scheduled reminder endpoint |
| `EMAIL_API_KEY`, `EMAIL_FROM` | Optional | Email notifications through an API provider |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Optional | Email notifications through SMTP |
| `EXPO_ACCESS_TOKEN` | Optional | Remote push notifications to the mobile app |

On first provisioning, the script writes local reviewer credentials into the git-ignored runtime directory.

### Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

### Mobile

```bash
cd mobile
npm ci
npx expo start
```

See [mobile/README.md](mobile/README.md) for building the Android APK.

## Project structure

```
app/          Next.js routes, pages and API handlers
components/   Shared UI components
lib/          Domain logic: access policy, briefs, reminders, validation, data access
db/           Database schema
drizzle-postgres/  PostgreSQL migrations
scripts/      Provisioning, build and packaging scripts
tests/        Workflow tests
mobile/       Expo / React Native Android app
```

## Documentation

| Document | What it covers |
| --- | --- |
| [CLIENT-PROJECT-FLOW-AND-TESTING.md](CLIENT-PROJECT-FLOW-AND-TESTING.md) | Client guide, end-to-end flow and acceptance test plan, **start here** |
| [CUSTOMER-360-USER-GUIDE.md](CUSTOMER-360-USER-GUIDE.md) | Day-to-day user guide |
| [ARCHITECTURE.md](ARCHITECTURE.md) | System design and data model |
| [SUBMISSION.md](SUBMISSION.md) | Requirement coverage and evidence |
| [CLIENT-ACCEPTANCE.md](CLIENT-ACCEPTANCE.md) | Acceptance report and outstanding checks |

> An earlier prototype ran on Cloudflare Workers with D1. Production now runs on Vercel with Neon PostgreSQL; the remaining Cloudflare files are historical.
