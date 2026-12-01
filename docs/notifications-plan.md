# Plan: phone alerts and task activity log

Status: proposed on 2026-12-01, read against `origin/main` at `1340f34`. PR 1 is built on `feat/phone-alerts`. On 2026-12-01 a Firebase console test message arrived on a Windows PC in Chrome. It is not yet tried on a phone.

## What changes

A member's phone shows an alert when someone assigns them a task, when a task they created is completed, and the evening before their task is due. An Activity page shows who did what to the household's tasks.

## How it fits together

```
task change + activity entry   (one batch, in tasks.js)
        |
        +--> Activity page
        |
        +--> Cloud Function picks the recipient
                  --> users/{uid}/notifications --> Cloud Function --> phone
```

Decided on 2026-12-01: Firebase Cloud Functions on the Blaze plan ([required for Functions](https://firebase.google.com/docs/functions/faq-and-troubleshooting)).

## Data shape

- `activity/{id} = { householdId, actorId, action, target: { type: "task", id, title }, assigneeId, creatorId, createdAt, expireAt }`.
- `actorId` comes from the signed-in account. No caller passes it.
- `action` is `task.created`, `task.assigned`, `task.released`, `task.completed`, `task.reopened`, or `task.deleted`.
- There is no `result` field. An entry exists only if the change was saved.
- `users/{uid}/pushTokens/{hash of token} = { token, locale, updatedAt }`, one per device.
- `users/{uid}/notifications` keeps its shape. It is the inbox, with read state per person.

Who is told:

| Action | Inbox item for | Phone alert |
| --- | --- | --- |
| `task.assigned` to someone else | The assignee | Yes |
| `task.assigned` to yourself | You, as `task_taken` (same as today) | No |
| `task.completed` | The creator, unless they completed it | Yes |
| All others | Nobody | No |

## Landing order

```
PR 1 -> PR 2 -> PR 3 -> PR 4 -> PR 5
                              -> PR 6
Real database rules: before PR 4 deploys
```

| PR | Change | Waits for | Operator review before merge |
| --- | --- | --- | --- |
| 1 | Register the phone | Web push key | Yes, permission prompt |
| 2 | Send inbox items to the phone | PR 1 | Yes, first server deploy |
| 3 | Write the activity log | PR 2 | Yes, stores new data |
| 4 | Build inbox items from the log | PR 3, database rules | Yes, changes who is told |
| 5 | Activity page | PR 4 | Yes, new page |
| 6 | Evening reminder | PR 4 | Yes, changes reminder timing |

PR 5 and PR 6 are independent of each other. Both edit `src/App.jsx` and the locale files.

## Step 0: your setup

- [ ] Set a budget alert in the Google Cloud console.
- [ ] Firebase console, Project settings, Cloud Messaging: generate the web push key pair.
- [ ] Put the public key in `.env` and Vercel as `VITE_FIREBASE_VAPID_KEY`.
- [ ] Note the Firestore location, which limits the function region.
- [ ] Run `firebase login` before PR 2.

## PR 1: register the phone

- [ ] Depends on: step 0. Your approval to add `VITE_FIREBASE_VAPID_KEY=` to `.env.example`.
- [ ] Files: `public/firebase-messaging-sw.js` (new), `src/services/firebase/push.js` (new), `client.js`, `index.js`, `src/pages/profile/ProfilePage.jsx`, `public/manifest.webmanifest` if needed, the locale files, `HOW-THIS-APP-WORKS.md`, tests.
- [ ] Change: an "Alerts on this phone" switch on Profile. The permission prompt opens only from that tap. Turning it off, or signing out, deletes this device's token.
- [ ] States: on, off, blocked, not supported, and "add to Home Screen first" for iPhone ([iOS 16.4 or later](https://webkit.org/?p=13878)).
- [ ] Result: a test message from the Firebase console arrives with the app closed.
- [ ] Unit: each state, register twice, sign out, failed token write.
- [ ] Live: on your phone, on the HTTPS preview deployment.

## PR 2: send inbox items to the phone

- [ ] Depends on: PR 1.
- [ ] Files: `firebase.json`, `.firebaserc`, `functions/` (new), `HOW-THIS-APP-WORKS.md`, tests.
- [ ] Change: a function on notification creation sends to every token of that user and deletes dead tokens. `task_taken` is not sent. Tapping the alert opens the task.
- [ ] Idempotent: tag each alert with the notification id, so a second run replaces the alert.
- [ ] Send `notification.title`, `notification.body`, `data.taskId`, and `data.notificationId`. The service worker from PR 1 reads those four.
- [ ] Carried over from PR 1: on app start, a device with alerts on saves its token again. Without this, a changed token or language is never stored.
- [ ] Result: assigning a task buzzes the assignee's phone. This works with today's browser-written notifications.
- [ ] Unit: `task_taken`, no token, several tokens, dead token, each locale, unknown `type`.
- [ ] Live: assign a test task from a second account, tap the alert, delete the task.

## PR 3: write the activity log

- [ ] Depends on: PR 2.
- [ ] Files: `src/services/activity/taskEvents.js` (new), `src/services/firebase/activity.js` (new), `src/services/firebase/tasks.js`, tests.
- [ ] Change: one pure function, `taskEvents(previous, next)`, returns the actions a change represents. `createTask`, `updateTask`, `completeTask`, and `deleteTask` add those entries to their batch. All task writes go through these four, including the AI chat.
- [ ] Change: no screen and no change to notifications yet.
- [ ] Result: each task change leaves one entry per action in Firestore.
- [ ] Unit: each action, an edit that changes only the title (no entry), reassigning, completing a completed task (no entry).
- [ ] Live: create, assign, complete, and delete a test task, then read the entries. Delete the test entries.

## PR 4: build inbox items from the log

- [ ] Depends on: PR 3, and real database rules (see "Risks").
- [ ] Files: `functions/`, `src/services/firebase/tasks.js`, `notifications.js`, `HOW-THIS-APP-WORKS.md`, tests.
- [ ] Change: a function on activity creation applies the table above. It checks that actor and recipient belong to the entry's household. Then delete `addTaskNotification`.
- [ ] Idempotent: the notification id is the activity id, created only if absent.
- [ ] Order: deploy the function first, then merge the app change. A phone still on the old app writes a notification and no entry, so nobody is told twice.
- [ ] Result: completion alerts work, and the server decides who is told.
- [ ] Unit: each row of the table, an actor from another household, a missing creator, a second run.
- [ ] Live: with two accounts, assign and complete a test task, check both phones, delete the task.

## PR 5: Activity page

- [ ] Depends on: PR 4.
- [ ] Files: `src/pages/activity/ActivityPage.jsx` (new), `src/store/activitySlice.js` (new), `store.js`, `activity.js`, `src/App.jsx`, `src/pages/home/HomePage.jsx`, the locale files, `firestore.indexes.json` (new), `HOW-THIS-APP-WORKS.md`, tests.
- [ ] Change: a list of the newest 50 entries, such as "Mom completed Wash dishes", opened from Home. A removed person shows as "Former member".
- [ ] Change: set a Firestore TTL policy on `expireAt`, 90 days. This number is a proposal.
- [ ] States: skeleton, error with retry, and empty with a link to `/tasks`.
- [ ] Result: the household sees who did what.
- [ ] Unit: the three states, each action's sentence, a former member.
- [ ] Live: at 375 px, in `en`, `vi`, and `zh-CN`.

## PR 6: evening reminder

- [ ] Depends on: PR 4.
- [ ] Why: a due date is stored as 00:00 at the start of that day, so today's "within 24 hours" check would alert at midnight.
- [ ] Files: `functions/`, `src/App.jsx`, `notifications.js`, `index.js`, `src/services/notifications/notificationText.js`, the locale files, `HOW-THIS-APP-WORKS.md`, tests.
- [ ] Change: a daily function at 18:00 `Asia/Ho_Chi_Minh` creates a notification for each open, assigned task due tomorrow. Delete the browser reminder and `ensureDueSoonNotification`.
- [ ] Idempotent: the id stays `due-soon-{taskId}-{dueAt}`.
- [ ] Assumption: Vietnam time, and 18:00 suits you.
- [ ] Result: one reminder per task, whether or not anyone opened the app.
- [ ] Unit: due today, tomorrow, in two days, completed, unassigned, second run.
- [ ] Live: create a test task due tomorrow, run the job by hand, delete the task.

## Checks for every PR

- [ ] `npm test`, `npm run lint`, and `npm run build` pass.
- [ ] The `verify-homemanager` skill passes in the browser pane with no console errors.
- [ ] Performance: gzip size from `npm run build` against a build of `origin/main`. Fail above 15 kB added for PR 1 and 3 kB for the others. These are proposed budgets.
- [ ] PR 2 and PR 4: time from the task change to the alert. Fail above 30 seconds on a warm function, a proposed limit with no baseline.

## Risks

- `src/firebase.rule` ends with a rule that allows everything. Stricter rules for `activity` do nothing while it is there, because any matching rule can grant access. Until it goes, anyone can fake an entry and put text on a lock screen. The membership check in PR 4 does not stop someone who copies real ids.
- The rules need: `activity` can be created only by a household member with `actorId` equal to their own id, and never edited or deleted from the app. Writing them is separate work and is not in these PRs. The deployed rules have not been compared with the file.
- Preview deployments use the live Firebase project. Test entries and alerts reach real accounts.
- `observeNotifications` keeps 15 inbox items and deletes older ones.

## Not in this plan

- Logging for documents, expenses, members, or smart home. Add them after the task log has been useful.
- The in-app toast and grouped notification list.
- Per-type mute settings and quiet hours.
