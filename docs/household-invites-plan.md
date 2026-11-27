# Plan: household access and invite codes

Status: proposed on 2026-11-26 and checked against `main` at `7ad52bc`. Nothing is built.

## What changes

New accounts join no household. An admin invites a person with a single-use code that expires. Firebase security rules limit each household's data to its members.

## What the code does today

- `registerWithEmail` puts every new account in one hard-coded household.
- `src/firebase.rule` allows anyone to read and write all of Firestore. The deployed rules are not known.
- `storage.rules` lets any signed-in user read every file. `src/firebase.rule` has a second, different storage block.
- The chat and scan routes check that the caller is signed in, not that the caller has a household. A stranger who registers can spend your Claude API credit.
- `createDocument` uploads photos before it writes the Firestore record, so a storage rule cannot look up the household from that record.

## Step 0: checks only you can do

- [ ] Copy the deployed Firestore rules and Storage rules from the Firebase console.
- [ ] Read the member list in the app and in Authentication. Remove accounts you do not know.
- [ ] Find what writes `meterReadings`. Nothing in this repo does. A client writer would be blocked by the new rules.

## Landing order

| PR | Change | Waits for | Your review before merge |
| --- | --- | --- | --- |
| 1 | Close open sign-up | Nothing | Yes, new screen |
| 2 | Security rules and rule tests | PR 1 deployed, step 0 | Yes, can lock out members |
| 3 | Remove a member | PR 2 | Yes, new action |
| 4 | Invite codes | PR 3 | Yes, new flow |
| 5 | Household name instead of "150-152" | Nothing | No |

PR 1 to PR 4 run in order. PR 5 can land at any time, but it shares the locale files, so rebase it.

## Data shape

- `users/{uid}`: `householdId` is `null` or one household. `role` is `member` or `admin`. A new account is `null` and `member`.
- `invites/{code}`: `householdId`, `createdBy`, `createdAt`, `expiresAt`, `usedBy`. The code is the document ID.
- A code is 10 random characters from `crypto.getRandomValues`, without `0`, `O`, `1`, `I`, or `L`.
- A code works when `usedBy` is `null` and `expiresAt` is later than server time. There is no status field.
- A join is one batch: set `invites.usedBy`, set the user's `householdId` and `inviteCode`, and add the uid to `households.memberIds`.

Assumed, change if wrong: a code lasts 48 hours and admits one person. There is no "create a household" flow and no switching between households.

## PR 1: close open sign-up

- [ ] Depends on: nothing.
- [ ] Files: `services/firebase/auth.js`, `tasks.js`, `constants.js`, `App.jsx`, a new `pages/household/NoHouseholdPage.jsx`, `api/ChatBot/_chat-api.mjs`, `api/ScanDocument/_scan-api.mjs`, locales, `HOW-THIS-APP-WORKS.md`.
- [ ] Change: new accounts get `householdId: null`. Remove the `AuCoHouseholdId` defaults. A signed-in user without a household sees only "Ask your admin to add you", with verify email and log out. The chat and scan routes refuse such a user.
- [ ] Operator addition: Home is an empty page that asks the user to ask an admin for an invitation code. The navigation shows only **Home** and **Profile**. A button opens a card with a code field. Until PR 4, submitting says that codes are not available yet.
- [ ] Result: a new account sees no household data. Existing members notice nothing.
- [ ] Unit: register writes `null` and does not touch `memberIds`. The gate shows the screen for `null`. Both routes return 403 for `null`.
- [ ] Live: you register a new test account. Pass when it sees only the new screen. Sign in as an existing member. Pass when Home shows the same data.
- [ ] Perf: n/a, one profile read that the server routes add. Check that chat still answers.

Until PR 4, you add a person by setting `householdId` in the Firebase console.

## PR 2: security rules and rule tests

- [ ] Depends on: PR 1 live on production, and step 0.
- [ ] Files: `src/firebase.rule`, `storage.rules`, new `firebase.json`, new rule tests, `package.json`, `services/firebase/documents.js`.
- [ ] Operator addition: write the rules down in `firebase.md` first, and keep them simple. An admin has full clearance over the app. A user is limited, "as refer to documents". Confirm with the operator what that limit is before writing rules.
- [ ] Needs your OK: the dev dependency `@firebase/rules-unit-testing`. The Firebase CLI and Java are already on this machine.
- [ ] First: prove in the emulator that rules can accept the PR 4 join batch and reject each part alone. If they cannot, stop and plan a server function.
- [ ] Change, reads and writes limited to members for `tasks`, `documents`, `expenses`, `meterReadings`, `households`, and `households/{id}/apis/aqara`.
- [ ] Change, `users`: nobody changes their own `householdId` or `role`. Admins change `role` in their own household. Members may update a teammate's `myTasks` and create a teammate's notification, because `tasks.js` does both.
- [ ] Change, storage: new photos go to `households/{householdId}/documents/{documentId}/images/`. Old paths stay readable to the household that owns the record.
- [ ] Change: keep one storage rules file, not two.
- [ ] Result: another household or a signed-out visitor reads nothing.
- [ ] Unit: for each collection, a member passes and an outsider fails. A user cannot make themselves admin.
- [ ] Live: you publish the rules in the console. Walk tasks, documents with a photo, finance, notifications, smart home, and chat. Pass when no "permission denied" appears.
- [ ] Perf: time from reload to Home data, median of 5, baseline measured before publishing. Fail above baseline plus 20%.
- [ ] Rollback: keep the step 0 copy of the old rules, and paste it back if members are locked out.

## PR 3: remove a member

- [ ] Depends on: PR 2.
- [ ] Files: `services/firebase/households.js`, `HouseholdMembersPage.jsx`, rules, locales.
- [ ] Change: an admin removes another member after a confirm step. `householdId` becomes `null`, `role` becomes `member`, and `memberIds` loses the uid. An admin cannot remove themselves.
- [ ] Result: the removed person loses access to data and sees the no-household screen after a reload.
- [ ] Unit: a member cannot remove anyone. An admin cannot reach another household.
- [ ] Live: remove the test account. Pass when it can no longer read household data.
- [ ] Perf: n/a, one write.

Their old tasks keep the assignee ID. Decide in review whether to unassign them.

The operator skipped PR 2 on 2026-11-27, so PR 3's rule changes and rule tests were not done.

## PR 4: invite codes

- [ ] Depends on: PR 3.
- [ ] Files: new `services/firebase/invites.js`, `HouseholdMembersPage.jsx`, `NoHouseholdPage.jsx`, `authSlice.js`, rules, locales.
- [ ] Change, admin: **Invite someone** shows a code with **Copy** and **Share**. Unused codes are listed with **Cancel**.
- [ ] Change, new person: a code field and **Join**. Wrong, expired, and used codes show one message. A network failure offers **Retry**.
- [ ] Change, rules: only that household's admin creates, lists, or cancels invites. Anyone signed in can get one by exact ID. `expiresAt` is at most 49 hours ahead. A join needs the whole batch, and the role stays `member`.
- [ ] Result: a person joins without anyone opening the console.
- [ ] Unit: reuse, expiry, listing by a stranger, and a join as admin all fail in the emulator. Screen states have component tests.
- [ ] Live: create a code, join with the test account, then try the same code with a second one. Pass when the first joins and the second is refused.
- [ ] Perf: time from **Join** to Home, median of 5. Fail above 3 seconds.

A share link (`/join?code=`) can follow later.

The operator skipped PR 2 on 2026-11-27, so PR 4's rule changes and emulator tests were not done.

## PR 5: household name

- [ ] Depends on: nothing.
- [ ] Files: `AuthPageLayout.jsx`, `HomePage.jsx`, locales.
- [ ] Change: Home reads the name from `households/{id}`. The login heading drops "150-152", because a signed-out visitor has no household.
- [ ] Operator addition: search the whole app for places where the household name is hard-coded, not only the two files above.
- [ ] Result: no screen has the address typed in.
- [ ] Unit: Home shows the record's name, and neutral text when it is missing.
- [ ] Live: check the login page and Home in en, vi, and zh-CN at phone width.
- [ ] Perf: n/a, one small read.

## Unproven

- That security rules alone can enforce the join batch. PR 2 proves it first.
- What the deployed rules allow today.
- Who writes `meterReadings`.
