# How HomeManager works

Written on 2026-11-25 against `main` at commit `9b7ceb4`, after the photo-scan branch was merged. It describes what was true then. Check the current code before relying on a detail.

To read this guide as a styled page with the diagrams drawn, run `npm run guide:page` and open `guide-page/how-homemanager-works.html` in a browser. The page loads Mermaid and its fonts from public CDNs, so it needs an internet connection.

## The short version

HomeManager is a single-page React app that talks to Firebase straight from the browser. There is no app server. Firestore listeners started in [src/App.jsx](src/App.jsx) copy the household's data into Redux. Pages read Redux, and they write back through small functions in [src/services/firebase/](src/services/firebase/). The listener then brings the write back into Redux, so a page never patches state after saving.

Three groups of server routes exist only to keep secrets out of the browser. `/api/ChatBot` and `/api/ScanDocument` hold the Claude API key. `/api/aqara/*` holds the Aqara smart-home keys. Each route checks the caller's Firebase sign-in, then forwards the request.

Two facts change how you review this code:

1. The Firestore rules in the repo let anyone read and write everything. Every admin or member check in the code is a UI check, not a security boundary. See [Security model](#security-model).
2. [README.md](README.md) and [PRODUCT.md](PRODUCT.md) are out of date. They call the AI chat a stub and Smart Home a demo. Both are live: the chat runs on Claude Haiku and Smart Home switches real Aqara devices.

## What is implemented today

| Area | Route | State | Data |
| --- | --- | --- | --- |
| Sign in, register, reset password | `/login`, `/register`, `/reset-password` | Working | Firebase Auth and `users/{uid}` |
| Email links (new password, verify email) | `/auth/action` | Built. Firebase links reach it only after the console's custom action URL points to it | Firebase Auth |
| Home dashboard | `/` | Working | tasks, expenses, meter readings, Aqara switches |
| No-household screen | `/` for a signed-in user with no household | Working. A person joins with an invitation code | `users/{uid}`, `invites`, `households` |
| Tasks | `/tasks`, `/tasks/:taskId` | Working | `tasks` |
| Documents | `/documents`, `/document/:id` | Working, including photo scan | `documents` and Storage |
| Finance | `/finance` | Working | `expenses` |
| Electricity and water | `/electricity`, `/water` | Built, but no data. Nothing in this repo writes readings | `meterReadings` |
| Smart home | `/smart-home` | Working against real Aqara switches and a Tuya AC. Rooms are made in the app, each device in at most one | `/api/aqara/*`, `/api/tuya/*`, `households/{id}/smartHome/layout` |
| AI chat | `/chat` | Working. Changes wait for the user to confirm | `/api/ChatBot`, `/api/ScanDocument` |
| Notifications | bell on Home, `/notifications` | Working, but reminders only run while the app is open | `users/{uid}/notifications` |
| Profile and members | `/profile`, `/household-members` | Working. Admins change roles, remove other members and manage invitation codes | `users`, `households`, `invites` |
| Family card on Home | section on `/` | Working. Lists the household members with the status each one sets | `users` |
| Quick actions on Home | section on `/` | Working. One tap sets your status and switches the lights you picked | `users`, `/api/aqara/*` |
| Aqara push | `/api/aqara/push` | Logs incoming pushes and stores nothing | none |

Checked on 2026-11-25: `npm test` passed 302 tests in 40 files. In the running app, Home, Documents, Finance, Smart home and Chat loaded with no console errors. A read-only chat question made the round trip described in [AI chat](#ai-chat).

## The system, one piece at a time

Most of the app is the browser and Firebase. The Firebase web SDK runs in the page, and the Firestore security rules are the only thing between the page and the data.

```mermaid
flowchart LR
  B["Browser: React app"] <-->|"Auth, Firestore listeners and writes, Storage uploads"| F[("Firebase")]
```

The Claude routes come next. They verify the caller's Firebase ID token, then call Claude with the server's API key.

```mermaid
flowchart LR
  B["Browser: React app"] <--> F[("Firebase")]
  B -->|"POST with Firebase ID token"| R1["/api/ChatBot<br/>/api/ScanDocument"]
  R1 -->|"verify token"| F
  R1 -->|"API key"| C["Claude API"]
```

The Aqara routes follow the same pattern. They also keep the Aqara session (tokens) in Firestore, reached with the caller's own ID token.

```mermaid
flowchart LR
  B["Browser: React app"] <--> F[("Firebase")]
  B --> R1["/api/ChatBot<br/>/api/ScanDocument"] --> C["Claude API"]
  B -->|"ID token"| R2["/api/aqara/switches<br/>/api/aqara/switches/toggle"]
  R2 -->|"read and save the Aqara session"| F
  R2 -->|"signed requests"| A["Aqara cloud, sg region"]
```

Two writers live outside this repo. An IoT meter gateway is expected to write daily readings into Firestore, and Aqara can push device changes to a route that only logs them.

```mermaid
flowchart LR
  B["Browser: React app"] <--> F[("Firebase")]
  B --> R1["Claude routes"] --> C["Claude API"]
  B --> R2["Aqara routes"] --> A["Aqara cloud"]
  G["IoT meter gateway<br/>not in this repo"] -->|"writes meterReadings"| F
  A -->|"HTTP push"| P["/api/aqara/push<br/>logs only"]
```

The routes run in two places with the same code. Each route has one transport-free handler (`createChatApi`, `createScanApi`, `createAqaraApi`) and two thin adapters. In development, Vite plugins registered in [vite.config.js](vite.config.js) mount the handlers as middleware, so `npm run dev` serves `/api/*` on port 5173. The plugins only run under the dev server, so `npm run preview` has no `/api/*` routes. On Vercel, the files under [api/](api/) are serverless functions, and [vercel.json](vercel.json) sends every path that does not start with `/api/` to `index.html`. Change the handler, not the adapters.

| Route | Handler | Dev adapter | Vercel adapter | Server env vars |
| --- | --- | --- | --- | --- |
| `POST /api/ChatBot` | [api/ChatBot/_chat-api.mjs](api/ChatBot/_chat-api.mjs) | [api/ChatBot/_vite-plugin.mjs](api/ChatBot/_vite-plugin.mjs) | [api/ChatBot/index.js](api/ChatBot/index.js) | `ANTHROPIC_API_KEY`, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID` |
| `POST /api/ScanDocument` | [api/ScanDocument/_scan-api.mjs](api/ScanDocument/_scan-api.mjs) | [api/ScanDocument/_vite-plugin.mjs](api/ScanDocument/_vite-plugin.mjs) | [api/ScanDocument/index.js](api/ScanDocument/index.js) | same as above |
| `GET /api/aqara/switches`, `POST /api/aqara/switches/toggle` | [IoT/aqara-api.mjs](IoT/aqara-api.mjs) | [IoT/aqara-vite-plugin.mjs](IoT/aqara-vite-plugin.mjs) | [api/aqara/](api/aqara/) | `AQARA_*`, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID` |
| `/api/aqara/push` | [api/aqara/push.js](api/aqara/push.js) | none, Vercel only | same file | none |

Every route checks sign-in the same way. `requireFirebaseUser` posts the ID token to Firebase's `accounts:lookup` REST endpoint with the public web API key and reads back the uid. There is no Admin SDK and no service account. The function is copied in [api/ChatBot/_chat-api.mjs:285](api/ChatBot/_chat-api.mjs#L285) and [IoT/aqara-api.mjs:19](IoT/aqara-api.mjs#L19).

The chat and scan routes then call `requireHouseholdMember` ([api/ChatBot/_chat-api.mjs:325](api/ChatBot/_chat-api.mjs#L325)). It reads `users/{uid}` through the Firestore REST API with the caller's own ID token and returns 403 `no-household` when `householdId` is empty or the profile is missing. A failed read returns 503, so the check fails closed. The Aqara routes find the household from the same document in [IoT/aqara-firestore.mjs](IoT/aqara-firestore.mjs). No route checks role.

Node and the browser share a few constant files: [src/data/appPreferences.js](src/data/appPreferences.js), [src/services/documents/categories.js](src/services/documents/categories.js) and [src/services/finance/categories.js](src/services/finance/categories.js). The routes import them directly, so these files must stay free of browser-only imports. `BILLING_CYCLE_VALUES` is copied into the chat route, and a test keeps it equal to [src/services/finance/bills.js](src/services/finance/bills.js).

## Boot and sign-in

[src/main.jsx](src/main.jsx) imports [src/i18n.js](src/i18n.js), which picks the language before the first render. It then renders `App`, which wraps everything in the Redux `Provider`. `AppContent` applies the theme to `<html>` and starts the listeners.

Sign-in has two steps. Firebase Auth says who you are. Then the `users/{uid}` document says which household you belong to and whether you are an admin. If an account has no profile document, the app creates one with no household.

```mermaid
sequenceDiagram
  participant Auth as Firebase Auth
  participant App as App.jsx
  participant FS as Firestore users/{uid}
  participant Store as Redux auth slice
  App->>Store: setAuthLoading
  Auth-->>App: onAuthStateChanged(user)
  App->>FS: getUserProfile(uid)
  alt profile exists
    App->>Store: setAuthUser with role and householdId
  else no profile
    App->>Auth: signOutUser
    App->>Store: setAuthError
  end
```

`AuthGate` ([src/App.jsx:108](src/App.jsx#L108)) shows a skeleton while the status is loading and an error screen on error. It sends guests to `/login` and sends signed-in users away from the auth pages. The auth pages are lazy-loaded.

A signed-in user with no `householdId` gets only Home and Profile. `HouseholdGate` ([src/App.jsx:141](src/App.jsx#L141)) sends them from every other private route to `/`, where `HomeRoute` shows [NoHouseholdPage](src/pages/household/NoHouseholdPage.jsx) instead of `HomePage`. That page asks them to get an invitation code from an admin and has a card with a code field. Submitting the code joins the household, as described in [Invitation codes](#invitation-codes). `BottomNav` shows only Home and Profile, and Profile hides Household members and Notifications. No household listener starts and the Aqara switches are not fetched. Both gates sit inside `AuthGate`, which waits for the profile, so a member never sees the no-household screen while it loads.

Login sets Firebase persistence to local storage or session storage, depending on "Remember me". Registration (`registerWithEmail` in [src/services/firebase/auth.js](src/services/firebase/auth.js)) creates the Auth user, then writes `users/{uid}` with role `member` and `householdId: null`. It does not touch `households.memberIds`, and a caller cannot pass another household or role. An admin adds the new person with an invitation code.

Registration has a likely race that I did not test. Creating the Auth user fires the auth observer straight away, and the observer reads `users/{uid}` before the profile batch has committed. If the read wins, the observer finds no profile and signs the new user out.

The profile is read once, at sign-in. A role or household change made later shows only after a reload. Two places patch `auth.user` by hand. `ProfilePage` does it after a new profile picture, and `NoHouseholdPage` dispatches `joinedHousehold` after a join.

An admin removes another member on `/household-members`. The remove button opens a confirm step that names the person. `removeHouseholdMember` ([src/services/firebase/households.js:86](src/services/firebase/households.js#L86)) then commits one batch: `users/{memberId}` gets `householdId: null` and `role: "member"`, and `households/{householdId}.memberIds` loses the uid. It refuses a missing id and the signed-in user's own uid. The page runs one role change or removal at a time. Members see no remove button. All of these checks are in the browser. The Firestore rules do not enforce any of them, so anyone can write the same fields directly, including the removed person putting their own `householdId` back.

What removal leaves behind:

- Their tasks keep `assignedTo`. A task they had taken still shows as taken, with "Assigned member" in place of a name. On the task page nobody can release or complete it. An admin can reassign or unassign it on the task page or in the chat, or delete it.
- Finance leaves out the payer name and Documents hides the responsible member when the id is not in the member list. Notifications show no member names.
- The removed person's open tab keeps the old `householdId` and role until a reload. Its listeners stay on the old household. Under the repo's open rules they keep receiving its data, and the tab can still write to it. Chat and scan answer 403, because they read `users/{uid}` on every request. The Aqara routes answer 503 `no-household` for the same reason. After a reload they see the no-household screen.

## The data loop

Every list in the app follows the same loop, so once you know it, every feature page reads the same way.

The read side is a Firestore query filtered by `householdId`. `onSnapshot` calls a service function, which converts Firestore Timestamps to ISO strings so Redux state stays serializable. The result lands in a slice, and pages read it with `useSelector`.

```mermaid
flowchart LR
  FS[("Firestore query<br/>where householdId == X")] -->|"onSnapshot"| S["observeX in services/firebase"]
  S -->|"Timestamps to ISO strings"| R["Redux slice<br/>items, loading, error"]
  R -->|"useSelector"| P["Page"]
```

The write side goes from the page to a service function, which usually writes several documents in one `writeBatch`. Firestore applies the write locally first, the listener fires, and the page re-renders from Redux.

```mermaid
flowchart LR
  FS[("Firestore")] -->|"onSnapshot"| S["observeX"] --> R["Redux slice"] --> P["Page"]
  P -->|"createX, updateX, deleteX"| W["service function<br/>often a writeBatch"]
  W --> FS
```

So pages do not dispatch after saving. The one exception is `TaskDetailPage`, which dispatches `removeTask` after a delete. The listener would remove the task anyway.

All six listeners start in `AppContent`:

| Slice | Service function | Keyed by | Where |
| --- | --- | --- | --- |
| `documents` | `observeDocuments` | `householdId` | [src/App.jsx:231](src/App.jsx#L231) |
| `tasks` | `observeTasks` | `householdId` | [src/App.jsx:245](src/App.jsx#L245) |
| `expenses` | `observeExpenses` | `householdId` | [src/App.jsx:259](src/App.jsx#L259) |
| `meters` | `observeMeterReadings` | `householdId` | [src/App.jsx:273](src/App.jsx#L273) |
| `members` | `observeHouseholdMembers` | `householdId` | [src/App.jsx:300](src/App.jsx#L300) |
| `notifications` | `observeNotifications` | `userId` | [src/App.jsx:314](src/App.jsx#L314) |

Each effect returns the unsubscribe function and clears its slice when the key goes away, so signing out stops every listener and empties the data.

Three slices are not fed by listeners. `aqara` is filled by async thunks that call `/api/aqara`. `chat` is filled by thunks that call `/api/ChatBot` and lives in memory only, so a reload clears the conversation. `theme` reads and writes local storage.

Home reads the household's `name` itself, through `useHouseholdName` and `observeHousehold`, because no other page shows it. Until a name arrives, and when the record has none or cannot be read, Home says "Your home" instead. No screen has the household name or address written in the code.

Every list slice has the shape `{ items, loading, error }`. The `members` slice keeps `byId` instead of `items`. Pages turn the shape into the three states that workflow rule 9 requires: `SkeletonScreen` while loading, an error with a retry, and an empty state that offers the next action. Retry reloads the whole page, because the listeners live in `App`, not in the page.

The Firestore data looks like this:

```mermaid
erDiagram
  households ||--o{ users : "householdId"
  households ||--o{ tasks : "householdId"
  households ||--o{ documents : "householdId"
  households ||--o{ expenses : "householdId"
  households ||--o{ meterReadings : "householdId"
  households ||--o| aqaraSession : "apis/aqara"
  households ||--o{ invites : "householdId"
  users ||--o{ notifications : "subcollection"
  tasks |o--o| expenses : "expenseId and source"
  documents ||--o{ expenses : "source"
```

## Features

### Family status card

[FamilyStatusCard.jsx](src/pages/home/FamilyStatusCard.jsx) sits at the top of Home, in place of the greeting, which is commented out in `HomePage.jsx`. The household name is not shown on Home while it is. It reads `state.members`, which `App.jsx` already observes, and lists the signed-in member first and the rest by name. It shows loading and error states, and a person who is alone gets a link to `/household-members`. Each member has a card in a horizontal row that snaps card by card, with a slim scrollbar. Cards fade in once, and stay still under reduced motion. The bottom navigation holds Home, IoT, Documents, Chat and Profile, so Tasks is reached from the "View all" link on Home.

Tapping your own tile opens [StatusDialog](src/pages/home/StatusDialog.jsx). `updateMyStatus` writes `users/{uid}.status = { key, note, updatedAt }` for the signed-in user only. [status.js](src/services/members/status.js) holds the four keys, the 60-character note limit and the parsing. The dialog does not wait for the write, because a Firestore write does not settle while offline. A tile whose `updatedAt` is still empty says "Not synced yet", and a rejected write shows an error. Removing a member deletes their status. A status cannot be cleared from the app, only changed.

The "only your own status" limit is enforced by this app, not by Firestore. `src/firebase.rule` lets anyone read and write it. The household owner accepted that risk on 2026-11-30.

### Quick actions

[QuickActionsCard.jsx](src/pages/home/QuickActionsCard.jsx) sits below the family card. Its three buttons come from the table in [routines.js](src/services/routines/routines.js): "I'm home", "Heading out" and "Going to sleep". A tap calls `updateMyStatus` with no note, so it clears the earlier note. It does not wait for the write, and a rejected write shows an error.

A tap then switches your lights: on for "I'm home", off for the other two. "Choose my lights" opens [MyLightsDialog](src/pages/home/MyLightsDialog.jsx), which lists switches by Aqara room. The ticked ids are saved to `users/{uid}.lights`, and removing a member deletes them. The `setSwitches` thunk in [aqaraSlice.js](src/store/aqaraSlice.js), also used by chat, sets them one at a time. The card then shows how many were done. A failed, offline or missing switch does not count and does not stop the others. With no lights picked, a tap sets the status only. The buttons wait while members or switches load. If Aqara failed to load, the status still saves and the card offers Retry for the lights.

### Tasks

A task's stored `status` is `pending` or `completed`. The four badges on screen (Pending, Taken, Overdue, Done) come from `getTaskStatus` in [src/components/TaskStatus.jsx](src/components/TaskStatus.jsx), which combines `status`, `assignedTo` and `dueDate`. `createTask` defaults `status` to `todo`, but every caller passes `pending`, and `selectAvailableTasks` only matches `pending`.

```mermaid
stateDiagram-v2
  [*] --> Open: admin creates
  Open --> Taken: a member takes it
  Taken --> Open: the assignee releases it
  Taken --> Done: the assignee marks it done
  Done --> Taken: the assignee reopens it
```

Overdue is not a state of its own. It is how an Open or Taken task with a past due date is shown.

The UI rule is that admins add, edit, assign and delete tasks. A member can take an unassigned open task and can release, complete or reopen a task assigned to them. The chat uses the same rule through [src/services/ai/taskPermissions.js](src/services/ai/taskPermissions.js). Shared filters such as "my open tasks" are memoized selectors in [src/store/tasksSlice.js](src/store/tasksSlice.js), so Home and the task list always agree.

Each write in [src/services/firebase/tasks.js](src/services/firebase/tasks.js) touches more than the task:

- `createTask` writes the task. If it is assigned, the same batch adds the id to `users/{assignee}.myTasks` and writes a notification for the assignee.
- `updateTask` reads the task first. When the assignee changes, it moves the id between the two users' `myTasks`, notifies the new assignee, and sets `assignedAt`. A status change sets `completedAt`.
- `completeTask` ([tasks.js:131](src/services/firebase/tasks.js#L131)) marks the task done. When an expense is given, the same batch creates it and links both ways: `task.expenseId` and `expense.source = { type: "task", id }`.
- `deleteTask` removes the id from `myTasks` and can delete the linked expense too.

When the assignee marks done a task that usually costs money and has no expense yet, [TaskDetailPage.jsx](src/pages/task/TaskDetailPage.jsx) first asks "How much did you spend?". Saving records the expense and completes the task in one batch. Skip completes it with no expense.

`users.myTasks` is kept in sync on every change, but nothing reads it. The selectors filter tasks by `assignedTo` instead.

### The task lifecycle, checked

The diagram above is the intended path. The chart below comes from a TLA+ model of one task, checked with the TLC model checker. The model covers every way the app can change a task: the task page, the task list, the Finance page and the chat's task actions, with one admin and one member. It checks three rules:

| Rule | What it means |
| --- | --- |
| `DoneHasAssignee` | Every finished task has an assignee, so someone can reopen it from the task page. |
| `ListsMatch` | A task is on its assignee's own task list (`users.myTasks`) and on nobody else's. |
| `PaymentLinkHolds` | A task that has a payment points at a payment that is still in Finance. |

All three break. The model stops at the first broken rule, so each red state breaks exactly one rule, and the chart draws only the shortest route into it.

```mermaid
---
title: "One household task: who can move it where"
---
stateDiagram-v2
  state "Legend" as legend {
    lg0: Breaks DoneHasAssignee or ListsMatch or PaymentLinkHolds
    lg1: Path to the DoneHasAssignee or ListsMatch or PaymentLinkHolds bug
  }
  class lg0 breaks
  class lg1 bugPath
  s0: Not added yet
  s1: Taken
  s2: Open, nobody on it
  s3: Done
  s4: Done, nobody assigned
  s5: Deleted
  s6: Points at a deleted payment
  s7: On a task list it should not be on
  [*] --> s0
  s0 --> s1: an admin adds it for someone in the chat
  s0 --> s2: an admin adds it
  s1 --> s2: the assignee lets it go or an admin unassigns it in the chat
  s1 --> s3: the assignee marks it done or an admin marks it done in the chat or the assignee marks it done and enters the cost
  s1 --> s5: an admin deletes it
  s2 --> s1: an admin assigns it in the chat or someone takes it
  s2 --> s2: someone presses Take
  s2 --> s4: an admin marks it done in the chat
  s2 --> s5: an admin deletes it
  s3 --> s1: the assignee reopens it or an admin reopens it in the chat
  s3 --> s5: an admin deletes it
  s3 --> s6: someone deletes its payment on Finance
  s1 --> s7: a Take pressed while it was open lands
  classDef breaks fill:#ffecee,stroke:#e72e3b,stroke-width:2.5px,color:#cd2834
  class s0 bugPath
  class s1 bugPath
  class s2 bugPath
  class s3 bugPath
  class s4 breaks
  class s4 bugPath
  class s6 breaks
  class s6 bugPath
  class s7 breaks
  class s7 bugPath
```

The checker found the path for each break. I replayed each path against the real write code (`tasks.js`, `expenses.js` and `chatSlice.js`) over an in-memory Firestore, and all three reproduced.

- **`DoneHasAssignee` breaks in "Done, nobody assigned".** An admin adds a task, then asks the chat to mark it done. `taskUpdateDenial` lets an admin change anything, so the task is saved as completed with no assignee. The task page offers Reopen only to the assignee, so from then on only the chat can reopen it. Unassigning a done task in the chat reaches the same state.
- **`PaymentLinkHolds` breaks in "Points at a deleted payment".** The assignee marks the task done and enters the cost, then someone deletes that payment on Finance. `deleteExpense` does not touch the task, so `task.expenseId` still points at it. The task page asks for the cost only while `expenseId` is empty, so if the task is reopened and done again, it never asks again.
- **`ListsMatch` breaks in "On a task list it should not be on".** Someone presses Take while the task is open, and before that write commits, an admin assigns the task to someone else. `updateTask` reads the task and then writes a separate batch, with no transaction. The late Take sets the assignee but removes nobody from their list, so the task sits on two people's lists. Two people pressing Take at nearly the same moment does the same. Nothing reads `myTasks` today, so the stale entry has no visible effect yet.

The model leaves out the task's other fields, notifications, the due-soon reminder and more than two people. Only Take is modeled as a read followed by a later write; release, delete and assign do the same read-then-write and are modeled as one step. Deleting the payment together with the task is left out, because no rule looks at a deleted task's payment. The chart does not draw steps that stay in one state, such as a Take that finds the task already deleted.

The model, its view, the chart and the checker's report are in [docs/statecharts/task-lifecycle/](docs/statecharts/task-lifecycle/). After a change to how tasks are written, update `TaskLifecycle.tla` to match and check it again with the pstack `statechart` skill, giving it `--view view.mjs` and a new `--out` folder. The skill needs Java and TLC. Its script assumes macOS or Linux, so on Windows it needs a copy that calls Git's `sh` and accepts CRLF line endings.

### Notifications

Notifications live in `users/{uid}/notifications`, one inbox per person. Two things create them.

Taking a task for yourself saves a `task_taken` note inside the task batch (`addTaskNotification`). Giving a task to someone else saves nothing in the batch. After the batch commits, `alertAssignee` ([notifications.js](src/services/firebase/notifications.js)) calls the `notifyAssignee` function, which saves a `task_assigned` item and sends the phone alert at once. If that call fails, the task stays saved and the assignee gets no alert.

A due-soon reminder comes from the browser. Every 15 minutes, while the app is open, [src/App.jsx:329](src/App.jsx#L329) looks for the user's open tasks due in the next 24 hours and calls `ensureDueSoonNotification` ([notifications.js:132](src/services/firebase/notifications.js#L132)). That function runs a transaction with the fixed id `due-soon-{taskId}-{dueAt}`, so two tabs or two checks never create a duplicate. No server job sends reminders. If nobody has the app open, no reminder is created.

`observeNotifications` shows the newest 15 and deletes older ones from the browser. The `task_completed` type has an icon and a text, but nothing creates it.

Phone alerts can be turned on per device, under Profile, once the account is in a household. [push.js](src/services/firebase/push.js) asks for permission, registers [firebase-messaging-sw.js](public/firebase-messaging-sw.js), gets a web push token with `VITE_FIREBASE_VAPID_KEY`, and saves it at `users/{uid}/pushTokens/{hash}`. Turning the switch off or signing out unsubscribes the device and deletes that document. An iPhone must open the app from the Home Screen first. A device with alerts on saves its token and language again when the app starts or the language changes (`refreshPush`).

The Cloud Function `sendPendingPushes` ([functions/index.js](functions/index.js)) runs every minute. It sends the inbox items of the last 10 minutes that are not marked `pushed` to all of that user's devices, in each device's language, deletes tokens that Firebase reports as dead, and marks the items. It is now the retry net for items whose send failed, and the only sender of due-soon reminders, which the browser saves. A database trigger is not possible, because Firestore is in `asia-southeast3`. `task_taken` is not sent. The titles are a copy of the app's, in [functions/push.js](functions/push.js). The helper `ping` in the same file saves an inbox item and sends the alert immediately, then marks the item `pushed`, so the timer skips it. `presence` and `notifyAssignee` both use it. `notifyAssignee` ([functions/taskAlert.js](functions/taskAlert.js)) checks that the caller, the task and the assignee share a household, and ignores a task assigned more than 2 minutes ago. Deploy with `firebase deploy --only firestore:indexes,functions --project <project id>`, which needs the Blaze plan. It was deployed on 2026-12-16. No alert from a task had been checked on a phone by then. The rest is planned in [docs/notifications-plan.md](docs/notifications-plan.md).

The HTTPS function `presence` ([functions/presence.js](functions/presence.js)) lets an iPhone automation set a member's status. It takes `POST { "event": "arrive" | "leave" }` with `Authorization: Bearer <personal key>`. The secret `PRESENCE_KEYS` holds `<sha256 of key>:<uid>` pairs, so no key is stored. `arrive` applies only from no status or Away, and `leave` from any status but Away. After the status commits, each calls `ping` for every other member with a `member_home` or `member_left` notification, so the alert is immediate. It uses the Admin SDK, which skips `src/firebase.rule`, so the uid must only ever come from the key. Before deploying, set the secret with `firebase functions:secrets:set PRESENCE_KEYS`; after changing it, deploy again. See [docs/wifi-arrival-plan.md](docs/wifi-arrival-plan.md).

### Documents

A document is a household record: a bill, insurance policy, warranty or property paper. It has a category, an amount in VND, a billing cycle, due and renewal dates, and image attachments.

`createDocument` in [src/services/firebase/documents.js](src/services/firebase/documents.js) uploads each image to Storage under `documents/{documentId}/images/` first, then writes the Firestore document with the download URLs. If any step fails, it deletes the images it already uploaded. `deleteDocument` works the other way round: images first, with failures logged and ignored, then the document. iPhone HEIC photos are converted to JPEG before upload by [src/services/images/heic.js](src/services/images/heic.js), so every browser can show them.

In the UI, only admins add and delete documents. Any member can mark a bill paid.

"Mark as paid" calls `markDocumentPaid` ([expenses.js:158](src/services/firebase/expenses.js#L158)). One batch creates an expense with `source = { type: "document", id }` and moves the document forward. A recurring bill gets its next due date and billing period from `getBillUpdatesAfterPayment` in [bills.js](src/services/finance/bills.js). A recurring due date moves past every whole cycle paid. A one-time bill becomes `isPaid`. Deleting a bill's latest payment puts the bill back as it was. Deleting an older one, or one recorded before this was added, leaves the bill alone.

### Photo scan

A photo scan turns one to three photos of a bill into a filled-in document form. It has two entry points: the scan step in [DocumentForm.jsx](src/components/form/DocumentForm.jsx) (Add document) and the camera button in the chat ([src/hooks/useChatScan.js](src/hooks/useChatScan.js)). Both call `scanDocument` in [src/services/ai/scanService.js](src/services/ai/scanService.js).

```mermaid
sequenceDiagram
  participant U as User
  participant B as Browser
  participant S as /api/ScanDocument
  participant C as Claude Haiku
  U->>B: pick 1 to 3 photos
  B->>B: HEIC to JPEG, shrink to 1800 px, re-encode (drops location data)
  B->>S: images and ID token
  S->>S: check token, body size, 1 to 3 JPEGs
  S->>C: photos, JSON schema output, no tools
  C-->>S: verdict and fields
  S->>S: parseScanReply drops anything malformed
  S-->>B: a draft, or not_document, or unreadable
  B->>U: form filled by mergeDraft, user reviews
  U->>B: Save
  B->>B: createDocument with the full-size photos
```

The commit that added it (`e6c11eb`) lists what must not be undone:

- The scan request gives the model no tools, because text in a photo is untrusted.
- The route validates the reply ([_scan-api.mjs:86](api/ScanDocument/_scan-api.mjs#L86)). An amount in another currency is never stored as VND.
- The privacy warning shows before a photo is sent.
- A scan never saves on its own and never marks a bill paid.
- Photos are shrunk so the request stays under Vercel's 4.5 MB body limit. The saved attachment is the full photo.

In the chat, the photo goes only to the scan route and never into the chat history. The history is resent every turn, and the chat route rejects bodies over 120,000 characters.

### Finance

The `expenses` collection is a ledger: one document per real payment. Three things create expenses: completing a task with a cost, marking a document paid, and the Add expense button on [FinancePage.jsx](src/pages/finance/FinancePage.jsx). Each expense records its `source`, so the Finance list links back to the task or document it came from.

[src/services/finance/summary.js](src/services/finance/summary.js) gives two views of the same expenses. The cash view counts the whole amount in the month it was paid. The spread view ("Monthly cost") splits an expense with a coverage period into equal monthly shares, so a year of wifi paid in January counts as one twelfth in each month.

Upcoming bills come from documents, not expenses: `getUpcomingBills` returns unpaid documents due in the next 30 days. All money is VND and is rounded to whole numbers on write. An admin or the person who created an expense can edit or delete it ([FinancePage.jsx:127](src/pages/finance/FinancePage.jsx#L127)).

### Electricity and water

These pages are read-only. A gateway outside this repo is expected to write one `meterReadings` document per meter per day: `{ householdId, meter, date: "YYYY-MM-DD", value, recordedAt }`, where `meter` is `electricity` or `water`. [MeterPage.jsx](src/pages/utility/MeterPage.jsx) and the Home cards summarize them with [src/services/meters/usage.js](src/services/meters/usage.js): a 12-month chart, a 14-day chart, the daily average and the change from last month. A meter that has not reported for 36 hours shows as offline. On 2026-11-25 the household had no readings, so both pages showed their empty state.

### Smart home

[SmartHomePage.jsx](src/pages/smarthome/SmartHomePage.jsx) shows the rooms made in the app, with their Aqara switches and Tuya air conditioner, and controls them. The rooms are in `households/{id}/smartHome/layout`, separate from the rooms in Aqara Home. All Aqara and Tuya traffic goes through the server, because their keys sign every request and must stay secret. The diagram shows the Aqara load. [IoT/README.md](IoT/README.md) covers the Tuya side.

```mermaid
sequenceDiagram
  participant P as SmartHomePage
  participant T as aqaraSlice thunk
  participant R as /api/aqara/switches
  participant FS as Firestore REST API
  participant A as Aqara cloud
  P->>T: loadAqaraSwitches (App at sign-in, or a reload button)
  T->>R: GET with ID token
  R->>R: verify token, get uid
  R->>FS: users/{uid}, then households/{id}/apis/aqara
  FS-->>R: openId and tokens
  opt token expires within 7 days, or Aqara rejects it
    R->>A: config.auth.refreshToken
    R->>FS: save the new tokens
  end
  R->>A: device list, model layout, rooms, one trait query
  A-->>R: devices and trait values
  R-->>T: switches: id, name, label, room, on, online, power
  T-->>P: aqara.switches
```

A switch id is `did:endpointId`, one per channel of a device. The toggle route re-reads the device and checks that the endpoint really is an on/off switch before it writes the `Output.OnOff` trait. The slice keeps `pending` and `toggleErrors` per switch id, so one failed switch never blanks the list.

The Aqara session is in Firestore so that stateless Vercel functions share refreshed tokens. It is seeded from `IoT/.aqara-session.json` in development or from `AQARA_*` env vars, which the one-off [IoT/aqara-setup.mjs](IoT/aqara-setup.mjs) script produces. [IoT/README.md](IoT/README.md) lists the read-only check scripts, and [IoT/docs/aqara-trait-calls.md](IoT/docs/aqara-trait-calls.md) explains the Aqara calls behind one page load.

[App.jsx](src/App.jsx) loads the switches once when a user signs in or the app is reopened, so the Home "Smart home" card has its count right away. Opening the Smart home page does not fetch again. Only its reload buttons do, so a change made on a wall switch shows after a reload.

### AI chat

The chat is an agent loop that runs in the browser. The server only forwards messages to Claude. Every tool the model asks for runs in the browser, against the Redux data, with the signed-in user's own permissions.

A plain question goes from the page through the slice and the route to Claude and back.

```mermaid
sequenceDiagram
  participant P as ChatPage
  participant S as chatSlice
  participant R as /api/ChatBot
  participant C as Claude Haiku
  P->>S: addUserMessage, then requestChatReply
  S->>R: messages, household snapshot, ID token
  R->>C: system prompt with the snapshot, tool list, messages
  C-->>R: reply blocks
  R-->>S: text, blocks, toolUses
  S-->>P: assistant message
```

Each request carries a household snapshot from `buildChatContext` ([src/services/ai/chatContext.js](src/services/ai/chatContext.js)): members, up to 50 open and 10 completed tasks, 40 recent expenses, 40 documents, 12 meter readings and the switch list, with only a few fields each. Dates in it are local calendar days. The route puts it in the system prompt next to today's date, which the browser sends and the route accepts only within a day of its own.

The snapshot is capped, so the model can also search. Four read tools (`search_tasks`, `search_documents`, `search_expenses`, `summarize_spending`) run in the browser over the full Redux data ([src/services/ai/queryTools.js](src/services/ai/queryTools.js)) without asking the user. `requestChatReply` ([chatSlice.js:25](src/store/chatSlice.js#L25)) sends the results back and asks again, for up to five search rounds per turn. A sixth search gets "Search limit reached", so the model has to answer.

```mermaid
sequenceDiagram
  participant S as chatSlice
  participant Q as queryTools.js
  participant R as /api/ChatBot
  S->>R: request
  R-->>S: toolUses: search_tasks
  S->>Q: runReadTool over the full Redux data
  Q-->>S: results as JSON
  S->>R: request again, with the results
  R-->>S: final text
```

A change waits for the user. The model can ask for `set_switches`, `create_task`, `update_task`, `delete_task`, `create_document`, `delete_document`, `set_language` and `set_theme`. It cannot edit documents, expenses or members.

```mermaid
flowchart TD
  A["Reply asks for a change"] --> B["chat.pendingActions"]
  B --> C["ActionCard describes the change"]
  C -->|"Confirm"| D["resolveChatActions(true)"]
  C -->|"Decline"| E["result: the user declined"]
  D --> F["ACTION_RUNNERS check the role and the input,<br/>then call the same service functions as the buttons"]
  F --> G["tool results go back,<br/>the model writes a follow-up"]
  E --> G
```

The runners in [chatSlice.js](src/store/chatSlice.js) treat the model's input as untrusted. They re-check admin-only actions, apply `taskUpdateDenial` to task changes, and validate dates, amounts, ids, languages and themes.

I checked the loop in the running app on 2026-11-25. A read-only question ("how many tasks are unassigned") made one `GET /api/aqara/switches`, because the thunk loads the switch list first if it was never loaded. It then made two `POST /api/ChatBot` calls. The first came back with a `search_tasks` call. The second came back with the answer.

The commit history (`eae5e7c`, `b4a9d77`) names rules a change must keep:

- Every `tool_use` the model sends must get a `tool_result` in the next request, even a declined or failed one. The slice keeps search results (`readResults`) next to pending changes and sends both together.
- `trimHistory` in [chatService.js](src/services/ai/chatService.js) drops old turns only at a message the user typed, so a tool call never loses its result. The browser sends at most 40 messages and 80,000 characters. The route refuses more than 40 messages or 120,000 characters.
- A reply that stopped at the token limit is rejected whole (`reply-truncated`), because it can hold a half-written tool call.
- The route strips thinking blocks before replaying history ([_chat-api.mjs:382](api/ChatBot/_chat-api.mjs#L382)). It rebuilds the system prompt every turn, and Claude rejects thinking blocks signed against a different prompt.
- The model is told to answer in plain text, because the app does not render Markdown.

Voice input ([src/hooks/useSpeechInput.js](src/hooks/useSpeechInput.js)) uses the browser's `SpeechRecognition` and only fills the text box.

### Invitation codes

An admin invites a person with a code that works once and lasts 48 hours. The person types it on the no-household screen and joins as a member. Nobody opens the Firebase console.

Every check below runs in the browser. PR 2 of [docs/household-invites-plan.md](docs/household-invites-plan.md), the security rules, was skipped. Firestore enforces none of single use, expiry, admin-only creation or the member role. Anyone who calls Firestore directly can create an invite for any household, reuse or extend a code, or set their own `householdId` and `role` without a code.

An invite is `invites/{code}`: `{ householdId, createdBy, createdAt, expiresAt, usedBy }`. The code is the document ID. It has 10 characters from `crypto.getRandomValues`, drawn without bias from `23456789ABCDEFGHJKMNPQRSTUVWXYZ`, so `0`, `O`, `1`, `I` and `L` never appear. The app shows it as two groups of five, such as `ABCDE-FGHJK`. A code works while `usedBy` is `null` and `expiresAt` is later than the joining browser's clock. There is no status field. All of it is in [src/services/firebase/invites.js](src/services/firebase/invites.js).

On `/household-members`, admins see an **Invitations** section ([HouseholdInvites.jsx](src/pages/profile/HouseholdInvites.jsx)). Members do not.

- **Invite someone** calls `createInvite`, which writes the document with `createdAt` from the server and `expiresAt` 48 hours after the admin's browser clock. The new code shows with **Copy**, and with **Share** where the browser has `navigator.share`. Copy fails on plain `http` outside `localhost`, because the browser gives no clipboard there, and the section says so.
- The list comes from `observeHouseholdInvites`, through [useHouseholdInvites](src/hooks/useHouseholdInvites.js). It queries `householdId == X` and `usedBy == null`. Equality filters need no composite index. The browser drops expired codes and sorts the rest. A code that expires while the page is open stays listed until the next snapshot. **Retry** after a load error starts a new listener.
- **Cancel** opens a confirm step, then `cancelInvite` deletes the document.

On the no-household screen, **Join** calls `joinHouseholdWithInvite`. It upper-cases the typed code and drops spaces and hyphens. A code that is not 10 characters from the alphabet is refused before any read. Then one transaction runs:

1. It reads `invites/{code}` and `users/{uid}`.
2. It refuses a user whose `householdId` is already set.
3. It refuses a missing, used or expired code. All three give the same error, so the screen shows one message and a guesser learns nothing about which codes exist.
4. It sets `invites/{code}.usedBy` to the uid, sets `householdId`, `inviteCode` and `role: "member"` on `users/{uid}`, and adds the uid to `households/{id}.memberIds`.

The plan asked for a batch. A transaction is used instead, because without rules a batch lets two people use one code at the same time. The transaction makes Firestore retry the later join, which then reads `usedBy` and is refused. After a success the page dispatches `joinedHousehold`. `HomeRoute` then shows `HomePage`, `BottomNav` shows every tab, and the `householdId` effects in `App.jsx` start the household listeners and fetch the Aqara switches.

The screen's card is in one phase at a time: `closed`, `editing`, `joining`, `invalid`, `already-member`, `denied` or `failed`. `denied` is `permission-denied`, which the deployed rules may return because nobody knows what they allow. `failed` is any other error, such as no network, and offers **Retry** with the same code.

Expiry uses two browser clocks. The admin's clock sets `expiresAt`, and the joining person's clock decides whether it has passed. A clock that is an hour wrong accepts or refuses a code an hour early or late. Only a security rule that compares `expiresAt` with `request.time` checks server time.

What each flow reads and writes, for whoever writes the rules:

| Flow | Reads | Writes |
| --- | --- | --- |
| Create | none | set `invites/{code}` |
| List | query `invites` where `householdId == X` and `usedBy == null` | none |
| Cancel | none | delete `invites/{code}` |
| Join | `invites/{code}` and `users/{uid}`, inside the transaction | update `invites/{code}.usedBy`, update `users/{uid}` (`householdId`, `inviteCode`, `role`), update `households/{id}.memberIds` |
| After a join | the household listeners in [The data loop](#the-data-loop), `households/{id}` for the name | none |

Used and expired invites are never deleted. A used one keeps `usedBy`, and the member's `users/{uid}.inviteCode` names the code they used.

## Cross-cutting pieces

- **Languages.** i18next bundles `en`, `vi` and `zh-CN` ([src/i18n.js](src/i18n.js)). Most keys are the English text itself, such as `t("Retry")`. Newer features use namespaced keys such as `chat.*` and `scan.*`. The choice is saved in local storage, and a first visit follows the browser language. The English file is small, because a missing English key falls back to the key itself. [src/__tests__/locales.test.js](src/__tests__/locales.test.js) finds every literal `t("...")` call in `src/` and checks that its key exists in `vi` and `zh-CN`, and that those two files have the same keys. It does not check `en`. `getLocale()` gives the `Intl` locale for money and dates.
- **Themes.** Six FlyonUI themes are listed in [src/data/appPreferences.js](src/data/appPreferences.js). `App.jsx` applies the chosen one as `data-theme` on `<html>` and saves it in local storage.
- **Styling.** Tailwind 4 and FlyonUI classes, with icons through `TablerIcon`. The conventions ask for no new custom CSS.
- **React Compiler.** It is on ([vite.config.js](vite.config.js)), so components are memoized automatically. The compiler reads property paths inside closures during render. That is why handlers in `FinancePage` take their target as an argument instead of reading state that can be null (see the comment near [FinancePage.jsx:141](src/pages/finance/FinancePage.jsx#L141)).
- **Tests.** Vitest, Testing Library and jsdom, configured in the `test` block of `vite.config.js` with [src/test/setup.js](src/test/setup.js). Tests sit in `__tests__` folders next to the code, including `api/` and `IoT/`. Firebase and `fetch` are mocked, so no test touches the live project. There is no CI workflow: `.github/` holds only the PR template, so tests and lint run only when someone runs them.
- **Conventions.** [CLAUDE.md](CLAUDE.md) and [src/conventions/](src/conventions/) set the rules: named exports, no hard-coded UI strings, Firebase calls only in `src/services/`, the three data states on every page, and the commit and PR format. [.claude/skills/verify-homemanager/](.claude/skills/verify-homemanager/SKILL.md) describes how a change is checked in the browser.

## Security model

This section describes the rule files in the repo. I did not check what is deployed in the Firebase console.

| Layer | What the repo has | What it means |
| --- | --- | --- |
| Firestore rules | [src/firebase.rule:11](src/firebase.rule#L11) is `match /{document=**} { allow read, write: if true; }`. Commit `f6c2998` added it "temporarily" while smart home and IoT were built | Anyone with the web config, which ships in the JavaScript bundle, can read and write every collection without signing in. That includes `households/{id}/apis/aqara`, which holds the Aqara access and refresh tokens |
| Roles | `role` on `users/{uid}`, checked with `selectIsAdmin` in pages and in the chat runners | UI only. A member can do anything an admin can by calling Firestore directly, including changing their own role, removing a member or rejoining after removal |
| Invitation codes | Single use, expiry, admin-only creation and the member role are checked in [invites.js](src/services/firebase/invites.js) and the pages | UI only. Anyone can create, read, reuse or delete `invites` documents, or join a household without a code, by calling Firestore directly |
| Storage rules | Two versions that disagree. The storage part of `src/firebase.rule` lets any signed-in user write document images. [storage.rules](storage.rules) lets only admins create files and has no rule that allows deleting document images | The README says to publish `storage.rules`. Under that file, deleting a document leaves its images in Storage, and the failure is only logged |
| Server routes | Require a valid Firebase ID token. Chat and scan also require a `householdId` on `users/{uid}`, and the Aqara routes need one to find the session | An account with no household is refused. Any member can spend Claude credit and switch devices. The open Firestore rules let anyone write their own `householdId`, so this check holds only once real rules are published |
| Data sent to Anthropic | Each chat request includes member names, tasks, expenses, documents, meter readings and switch states | Needed for the feature. Worth knowing for a privacy review |

## Known gaps and stale spots

- [README.md](README.md) and [PRODUCT.md](PRODUCT.md) call the chat a stub and Smart Home a demo. Both are live.
- [docs/ai-chat-contract.md](docs/ai-chat-contract.md) is the October plan for four parallel agents. `sendMessage` has a different signature now. Read it as history.
- The AI activity section was removed from Home. `src/firebase.rule` still has a rule for `users/{uid}/aiLogs`.
- Due-soon reminders only appear while a member has the app open. There is no scheduled job.
- `initHousehold`, `createHousehold`, `deleteHousehold` and `getAllTasks` are exported but not used.
- `clearTasks` sets `loading` to true. A user with no household cannot open the Tasks page, so no screen shows it today.
- Invitation codes are checked only in the browser, and expiry uses the browser clock. See [Invitation codes](#invitation-codes).
- Used and expired `invites` documents are never deleted.
- A removed member's taken tasks stay assigned to them. Whether to unassign them is not decided. A removed member's open tab sees household data until it reloads.
- `users.myTasks` is written on every assignment change and never read. A Take that lands after someone else's assignment leaves the task on two lists. See [The task lifecycle, checked](#the-task-lifecycle-checked).
- An admin can mark an unassigned task done from the chat, and then the task page offers Reopen to nobody.
- Deleting a task's payment on Finance leaves `task.expenseId` pointing at it, and the task page never asks for the cost again.
- `createTask` defaults `status` to `todo`, a value nothing else uses.
- `/api/aqara/push` only logs. Switch state on the page is as of the last load.
- No code in this repo writes `meterReadings`.
- Chat history is not saved anywhere.

## Where to start reading

1. [src/App.jsx](src/App.jsx): the routes, `AuthGate` and every listener.
2. [src/services/firebase/tasks.js](src/services/firebase/tasks.js) with [src/store/tasksSlice.js](src/store/tasksSlice.js): the data loop in its smallest complete form.
3. [src/pages/task/TaskDetailPage.jsx](src/pages/task/TaskDetailPage.jsx): how a page combines selectors, permission checks and service calls.
4. [src/services/firebase/expenses.js](src/services/firebase/expenses.js) and [src/services/finance/](src/services/finance/): the ledger and its two views.
5. [src/store/chatSlice.js](src/store/chatSlice.js), then [api/ChatBot/_chat-api.mjs](api/ChatBot/_chat-api.mjs): the agent loop.
6. [IoT/aqara-api.mjs](IoT/aqara-api.mjs) and [IoT/aqara-switches.mjs](IoT/aqara-switches.mjs): a server route in front of an outside API.
7. [src/firebase.rule](src/firebase.rule) and [storage.rules](storage.rules).

For why the code is the way it is, read the commit bodies with `git log`. Since late October they record the cause of each change and what a later change must not undo.
