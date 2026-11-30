# Plan: animated family status card

Status: proposed on 2026-11-26, rechecked against `origin/main` at `a1e98ea` on 2026-11-30. PR 1 is on `feat/family-status-card`. PR 2 is built on `feat/family-status-picker`. PR 3 is not built.

## What changes

Home gets a card that shows each household member and their status, with calm animation, phone width first. The card renders however many members exist, so 5 is not written into the code.

## Open choice: where status comes from

| Option | The card shows | Cost |
| --- | --- | --- |
| A. Each member picks it (recommended) | Home, Away, Busy, or Sleeping, plus a short note | One new field on the user document |
| B. Tasks | Open, overdue, and done counts | No new data, but says nothing about where the person is |
| C. Room switches | "Light on in their room" | A room-to-member mapping. It is a guess, and only as fresh as the last Aqara load |

This plan assumes A, with the open task count from B as a second line. If you pick B, drop PR 2. If you pick C, this plan needs a rewrite.

## Landing order

```
PR 1 (card) -> PR 2 (status) -> PR 3 (task count)
                  ^
        decision on Firestore rules
```

| PR | Change | Waits for | Operator review before merge |
| --- | --- | --- | --- |
| 1 | Card with real members and entry animation | Nothing. Branch from `origin/main` | Yes, for the look |
| 2 | Status field and picker | PR 1, rules decision | Yes, it adds an interaction and stores presence |
| 3 | Open task count | PR 2 | No |

The three PRs run one after another. All of them edit `FamilyStatusCard.jsx` and the locale files.

## Data shape

- `users/{uid}.status = { key, note, updatedAt }`.
- `key` is `home`, `away`, `busy`, or `sleeping`. Keep the list in one constant that the picker, the badge, and the service share.
- `note` is a trimmed string of 60 characters at most.
- A missing status or an unknown `key` shows "No status yet".
- `observeHouseholdMembers` passes `status` through and converts `updatedAt` to milliseconds, because Redux state must be serializable. A write that the server has not confirmed has `updatedAt: null`.
- `membersSlice` already holds the members and `App.jsx` already observes them. No new slice or listener.
- The AI chat context picks named member fields, so it does not receive `status`. Keep it that way unless someone asks for it.

## PR 1: card with real members

- [ ] Depends on: nothing.
- [ ] Files: `src/pages/home/FamilyStatusCard.jsx` (new), `src/pages/home/HomePage.jsx`, `src/locales/{en,vi,zh-CN}/translation.json`, `HOW-THIS-APP-WORKS.md`, `src/pages/home/__tests__/FamilyStatusCard.test.jsx` (new).
- [ ] Change: one tile per member with avatar or initial and name. The card replaces the AI activity section, which is deleted. It later moved to the top of Home, in place of the greeting, which is commented out. The bottom navigation swaps Tasks for IoT. Tiles fade and rise in once, one after another, using Tailwind `starting:` and `motion-safe:` classes. No new CSS or library.
- [ ] Result: Home lists the real household members.
- [ ] States: skeleton while members load, error with retry, and "only you so far" with a link to `/household-members`. An admin's link says to invite someone, because only admins can create codes. A user with no household never sees this card, because Home shows the no-household screen instead.
- [ ] Unit: the tests cover loading, error, only you (admin and member), and 5 members. The existing `HomePage` tests still pass.
- [ ] Live: on `/` at 375 px, every member has a tile and nothing scrolls sideways. In `vi` and `zh-CN`, no English text is left. With reduced motion on, nothing moves.
- [ ] Perf: see "Performance check".

## PR 2: status and picker

- [ ] Depends on: PR 1, and a decision on the Firestore rules under "Risks".
- [ ] Files: `src/services/firebase/households.js`, `src/services/firebase/users.js`, `src/services/firebase/index.js`, `FamilyStatusCard.jsx`, `src/components/TablerIcon.jsx`, the locale files, `HOW-THIS-APP-WORKS.md`, and tests.
- [ ] Change: add `updateMyStatus({ key, note })`, which takes the uid from Auth so a caller cannot name another member. Tapping your own tile opens a picker. Other tiles do not open it. Each tile shows the badge, the note, and the age of the status. A Home tile has a soft pulsing ring, and a status change cross-fades the badge.
- [ ] Change: `removeHouseholdMember` also deletes `status`, so an old presence does not follow the person into another household.
- [ ] Colors: `DESIGN.md` keeps red and blue for task status. Home uses a soft `success` badge. The other three use neutral badges told apart by icon and text.
- [ ] Offline: a Firestore write neither succeeds nor fails while offline. The picker does not wait for it. A tile with `updatedAt: null` says "Not synced yet". A rejected write shows an error and the old status returns.
- [ ] Result: a member sets a status and the other signed-in members see it without a reload.
- [ ] Unit: the tests cover service validation, a missing status, an unknown `key`, an unconfirmed write, a rejected save, and removal clearing the status.
- [ ] Live: set a status, reload, and it persists. Restore your original status afterward, and do not change another member's status.
- [ ] Perf: see "Performance check".

## PR 3: open task count

- [ ] Depends on: PR 2.
- [ ] Files: `src/store/tasksSlice.js`, `FamilyStatusCard.jsx`, the locale files, `HOW-THIS-APP-WORKS.md`, and tests.
- [ ] Change: add one selector that counts tasks by `assignedTo` where `status` is not `completed`, the same rule as `selectMyOpenTasks`.
- [ ] Result: each tile shows its open task count. A tasks error hides the count and does not show 0.
- [ ] Unit: the tests cover completed, unassigned, and failed-to-load tasks.
- [ ] Live: create a test task for yourself, see your count rise by 1, delete the task, and see it fall.
- [ ] Perf: see "Performance check".

## Checks for every PR

- [ ] `npm test`, `npm run lint`, and `npm run build` pass.
- [ ] The `verify-homemanager` skill passes in the browser pane with no console errors.

## Performance check

- Metric: gzip size of the JavaScript and CSS that `npm run build` reports.
- Baseline: build `origin/main` before the first edit of each PR.
- Fail: a PR adds more than 3 kB gzip. This limit is a proposed budget, not a measured one.
- Animation uses CSS `transform` and `opacity` only, with no new library.

## Risks

- Accepted on 2026-11-30: PR 2 goes ahead before the rules change. Until the rules are published, anyone can read each member's status.
- A status can be changed but not cleared from the app.
- `src/firebase.rule` lets anyone read and write the whole database. "Only your own status" would hold only on screen, and Home or Away tells a stranger whether the house is empty. Recommended: publish the new rules before PR 2. The other path is to accept the risk in writing.
- The rules draft in `firebase.md` (branch `docs/firebase-rules-draft`) lets a member change only their own name and picture. It must also allow their own `status`, or PR 2 breaks when the rules go live.
- The deployed rules have not been compared with the file.
- A hand-set status goes stale. The age on each tile makes that visible.

## Not in this plan

- Setting "Home" automatically from Wi-Fi. A web app cannot read the network name. It would need a phone automation that calls a server endpoint, and that is not decided.
