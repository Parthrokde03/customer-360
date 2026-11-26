# Customer 360 — a step-by-step guide for first-time users

Customer 360 helps Welspun GCC leaders remember what a customer said, who agreed to act, and what to discuss at the next meeting. A colleague who missed the original conversation can open the same customer’s brief and pick up where the team left off.

**Start here:** Open the [Customer 360 web app](https://customer-360-theta.vercel.app/). For a first walkthrough, use the web app and follow steps 1–8 in order. The Android instructions below describe the APK installed on the Samsung Galaxy A9 as of 26 November 2026.

## What you need

- A provisioned work email and password, with membership in the intended workspace. Ask the project administrator for your own account and access to a demo customer.
- An internet connection. Web and Android use the same service.
- For practice, use a designated demo workspace or a fictional account you are allowed to edit. Saving feedback and assigning actions updates shared records.

## Follow one customer from meeting to closure

Imagine a leader is meeting **North Plant Operations**, a fictional internal customer. The plant likes the weekly report but wants earlier notice when a shipment is delayed. The team promises to draft a notification procedure. Use this example throughout the walkthrough so you can see how the records connect.

### 1. Sign in and find your starting point

Open the web app, choose **Sign in**, and enter your work credentials. On **Overview**, look for the workspace banner, active customer count, and open commitments. If the banner says **Fictional demo workspace**, you are browsing illustrative data. Sign in to your private workspace before trying to save shared work.

### 2. Find or create the customer

Open **Customer 360°** and search for the customer by name. Open an existing account when possible so its history stays together. If your demo workspace needs a new account and your role allows it, select **Add Customer**. Enter the business unit, function, relationship owner and stakeholder details using the form. Save and reopen the customer profile.

The **customer** is the business or unit. A **stakeholder** is a person within that unit. The **relationship owner** is the GCC colleague accountable for the relationship. An individual follow-up can have a different action owner.

### 3. Schedule the meeting

Open **Meetings & Interactions → Schedule Meeting**. Choose the customer, date, meeting type and participants, then save. Open **Calendar** to find the meeting on its date. This creates a record of the planned interaction. You will record what the customer actually said in step 5.

### 4. Read the pre-meeting brief

Open **Customer Briefs** and select the customer. Before walking into the meeting, check three things:

1. **What happened last time?** Read the latest three to five interactions, earlier feedback, appreciations and concerns.
2. **What did we promise?** Check open actions, delayed commitments and the points to acknowledge.
3. **How is the relationship changing?** Review the customer sentiment trend alongside the written feedback.

A new customer can have a sparse brief. Return here after steps 5–7 to see how the records you created change it. For a first demonstration of the brief, select a populated demo customer.

### 5. Capture what the customer said

Open **Feedback Hub → Capture Feedback**. Select the customer and the corresponding meeting where applicable. Enter the date, participants, discussion summary and sentiment. Put positive feedback and concerns in their respective fields so the brief can surface them separately.

| Example field | Practice entry |
|---|---|
| Summary | Plant team wants earlier notice of shipment delays. |
| Appreciation | The weekly report is clear and arrives on time. |
| Concern | Shift supervisors hear about delays too late to adjust staffing. |
| Overall sentiment | Concerned |

### 6. Turn the promise into an assigned action

In the same feedback form, select **Requires an assigned action**. Enter an action description such as “Draft a shipment-delay notification procedure.” Select an active workspace member as **Action owner**, choose an **Action due date**, and save the feedback.

Open **Action Tracker** and find the new action. Check its customer, owner, due date and initial **Open** status. Saving the flagged feedback creates the linked action automatically. Creating another action manually for the same promise would duplicate the work.

### 7. Update the commitment and record closure

Open the action and change its status to **In Progress** when work begins. Add a progress note. If the commitment slips, record the delay and use **Escalations** when leadership intervention is needed. A **Delayed** status records the team’s assessment. **Overdue** means an open item has passed its due date.

When the procedure is delivered, add supporting evidence if applicable, enter closure remarks describing the outcome, and set the status to **Closed**. Record customer confirmation when required and actually received. Reopen the action to verify the saved status and evidence.

### 8. Verify the shared history

Return to **Customer Briefs** and choose the same customer. Find the shipment-delay concern and the weekly-report appreciation. Check the action’s current state in **Action Tracker** and the original note in **Feedback Hub**. A colleague with access to this customer should now be able to explain the concern, identify the owner, and find the outcome without contacting the original meeting leader.

## Where to go for other tasks

| If you want to… | Open |
|---|---|
| See an at-a-glance leadership summary | **Overview** |
| Find a business unit, stakeholder or relationship owner | **Customer 360°** |
| Review meeting history or upcoming dates | **Meetings & Interactions** or **Calendar** |
| Find what a customer said | **Feedback Hub** or the top-bar search |
| Review who owes what and when | **Action Tracker** |
| Bring a serious issue to leadership | **Escalations** |
| Prepare for the next customer discussion | **Customer Briefs** |
| Compare sentiment, recurring concerns, feedback themes or ageing actions | **Analytics & Insights** |
| Review urgent feedback, due dates or missing follow-up | Notification bell |
| Manage workspace membership and permissions | **Administration**, with the appropriate role |

## Use the installed Android app

1. Open **Customer 360°** on the Samsung. Sign in with your web account’s work email and password. The installed build has direct sign-in.
2. Tap **Customers**, find a customer and open its card. The installed brief shows open commitments and the last five feedback entries. Use the web **Customer Briefs** page for the full pre-meeting view.
3. From the customer brief, tap **Capture this conversation** to preselect the customer. Alternatively, tap **+ Capture** in the bottom bar and select the customer yourself.
4. Enter the summary, check the meeting date and sentiment, add optional context, and tap **Save**. To demonstrate synchronization, open **Feedback Hub** on the web with the same workspace and find the saved summary.
5. Tap **Actions** to update a commitment. The installed app offers **Attach evidence**. The camera upload failed during the earlier Samsung test. Use the web evidence flow for a client demonstration until taking, saving and reopening a photo passes on the phone.
6. Tap **Alerts** to review notifications and enable local due-date reminders. Scheduling was observed on the phone. Delivery at the scheduled time still needs verification.
7. To leave the workspace, open **Alerts**, scroll to **Sign out**, and confirm. The work-email sign-in screen returns.

The newer Android redesign is in the source tree. The installed APK predates it. Instructions that place sign-out in an Account sheet refer to that newer design. See the [redesign QA checklist](mobile/UI-QA.md) for the verification status.

## Who can see what?

Administrators manage workspace membership and settings. GCC leadership has broad visibility. Function heads see their functions and assigned customers, relationship owners see their customer accounts, and action owners see assigned work. Sensitive records can have additional restrictions. Two people may therefore see different counts or search results for the same workspace.

## How the software works

The web client uses **Next.js, React and TypeScript** on **Vercel**. The Android app uses **React Native and Expo**. Both call the same backend. The backend authenticates the request, checks membership and record permissions, and reads or writes **Neon PostgreSQL**. This shared storage is what makes a mobile feedback entry available on the web and lets the brief reflect later action updates.

For a code walkthrough, start with the [web workspace](app/workspace.tsx), [Android app](mobile/App.tsx), [record API](app/api/records/route.ts), and [relationship insights](lib/relationship-insights.ts). For installation and development configuration, see the [project README](README.md). Its historical Cloudflare demo uses a separate local setup; its older Android device-key instructions predate the installed email/password build.

## If something looks wrong

| Symptom | What to check |
|---|---|
| The screen says “Fictional demo workspace” | Sign in and verify the workspace banner before entering shared data. |
| A colleague can see a customer that you cannot | Check the workspace, assigned role, customer scope and sensitive-record permissions with the administrator. |
| Feedback was saved but no action appeared | Open the feedback and check whether an assigned action was requested, with an active owner, description and due date. |
| A brief has no appreciation or sentiment history | Check that feedback exists for that exact customer and that the relevant fields were filled. |
| A mobile save reported a network error | Refresh and look for the entry before retrying, so an uncertain response does not lead to duplicate feedback. |
| Your phone looks different from a redesign screenshot | Check which APK is installed. Updating the website or source code does not update a native Android installation. |

For a short presentation, demonstrate **Customer Briefs → Capture Feedback → Action Tracker → Customer Briefs** with one customer. The clearest ending is showing the next leader exactly where to find the promise and its outcome.
