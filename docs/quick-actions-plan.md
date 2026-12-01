# Plan: quick actions (routines)

Status: proposed on 2026-11-30, revised the same day after the status picker reached `main`. PR A is merged. PR B and PR C are built together on `feat/quick-actions-lights` (2026-12-01), checked on 2026-12-01 with one real light (on then off, as reported by Aqara) and not yet merged. The database rules were not published first.

## What changes

Home gets a "Quick actions" card below the family card. One tap sets your status and switches your lights.

| Action | Status | My lights |
| --- | --- | --- |
| I'm home | `home` | On |
| Heading out | `away` | Off |
| Going to sleep | `sleeping` | Off |

This is a **routine** (one tap, several steps). It is not a scene, which only sets devices, or an automation, which starts by itself.

## Data shape

```js
// src/services/routines/routines.js, the only list of actions
export const ROUTINES = {
  arrive: { labelKey: "routine.arrive", icon: "home", status: "home", lightsOn: true },
  leave: { labelKey: "routine.leave", icon: "door-exit", status: "away", lightsOn: false },
  sleep: { labelKey: "routine.sleep", icon: "moon", status: "sleeping", lightsOn: false },
};

// Firestore: users/{uid}.lights = ["did:endpointId"], the same string as a switch's `id`
```

## PRs and order

```
main -> PR A (card, status only) ----\
                                      -> PR C (my lights)  <- database rules published
main -> PR B (shared switch runner) -/
```

PR A and PR B are independent and branch from `main`. PR C waits for both.

| PR | Change | Operator review before merge |
| --- | --- | --- |
| A | Quick actions card that sets status | Yes, new interaction |
| B | One function that sets several switches, used by chat | Yes, chat switches real devices |
| C | "My lights" picker, and actions switch them | Yes, switches real devices |

PR A on its own saves one tap over the status picker. It ships the card and the table so that PR C only adds lights.

## How an action runs

1. Set the status with `updateMyStatus`. Do not wait for it, because the write does not settle while offline.
2. Set each ticked switch to `lightsOn`, one at a time. Each call names the target, so repeating it is safe.
3. Show the result, for example "2 of 3 lights on". A failed light does not stop the others or undo the status.

While an action runs, all three buttons are disabled. There is no confirm dialog.

## PR A: actions set status

- [ ] Depends on: nothing. The status picker is on `main`.
- [ ] Files: `src/services/routines/routines.js` (new), `src/pages/home/QuickActionsCard.jsx` (new), `src/pages/home/HomePage.jsx`, the three locale files, `HOW-THIS-APP-WORKS.md`, `.claude/skills/verify-homemanager/features/home.md`, tests.
- [ ] Change: three buttons below the family card.
- [ ] Result: one tap sets your status and your family card updates. The status note is cleared, because it described the earlier status.
- [ ] States: none for loading or empty, because the card loads no data and the actions are fixed. The family card above already shows the members error. A rejected save shows an error.
- [ ] Unit: each button sets its status, and a rejected save shows an error.
- [ ] Live: tap each action and see your family card change. Reload and see it kept. Check vi, zh-CN and phone width. Restore your status and note.
- [ ] Perf: build size in gzip, JavaScript and CSS, against `main` measured first. Fails above 2 kB added.

## PR B: one switch runner

`runSetSwitches` in `src/store/chatSlice.js` already sets switches one at a time and counts failures. The routine needs the same loop.

- [ ] Depends on: nothing.
- [ ] Files: `src/store/aqaraSlice.js`, `src/store/chatSlice.js`, tests.
- [ ] Change: move the loop into a `setSwitches(changes)` thunk that returns one result per switch. Chat only formats the results. It stops when the signed-in account changes.
- [ ] Result: chat behaves as before.
- [ ] Unit: the existing chat tests pass unchanged. New tests cover one failure among several, an unknown id and a sign-out midway.
- [ ] Live: with the owner watching, ask chat to switch one safe light on and off. Check the lamp. Restore it.
- [ ] Perf: build size against `main`. Fails above 0.5 kB gzip added.

## PR C: actions switch your lights

- [ ] Depends on: PR A, PR B, and database rules published (see Risks).
- [ ] Files: `src/services/firebase/users.js`, `households.js`, `index.js`, `src/services/routines/routines.js`, `src/pages/home/MyLightsDialog.jsx` (new), `QuickActionsCard.jsx`, `src/firebase.rule`, the locale files, `HOW-THIS-APP-WORKS.md`, tests.
- [ ] Change: a picker that lists switches by Aqara room, and the light step. Removing a member also deletes `lights`.
- [ ] States: no lights ticked, the card offers "Choose my lights" and the actions still set status. Switches loading, the actions are disabled with a note. Aqara failed, the status still sets and the card says the lights did not change, with Retry. No devices, the picker says so and links to Smart home.
- [ ] Result: "I'm home" turns on exactly the ticked switches.
- [ ] Unit: the right ids and target, one failure among several, an offline switch, a ticked switch that no longer exists, none ticked, Aqara loading and failed.
- [ ] Live: with the owner watching, tick one safe light, run on and off, and check the lamp. Restore the light, your ticks and your status.
- [ ] Perf: build size against its base. Fails above 3 kB gzip added.

## Checks for every PR

- [ ] `npm test`, `npm run lint` and `npm run build` pass.
- [ ] The `verify-homemanager` skill passes in the browser pane with no new console errors.

The gzip limits are proposed budgets.

## Not chosen

- Aqara scenes (`config.scene.run`). The server needs new routes, each person builds scenes in the Aqara app, and the status step still lives here.
- Guessing "my lights" from room names. A switch in your room may power a heater or a fan.
- Starting actions by time or location. The app only acts while it is open.

## Risks

- **The database is probably open to anyone, today.** `src/firebase.rule` has `allow read, write: if true` for every document, with no sign-in check. That includes `households/{id}/apis/aqara`, where the Aqara tokens are stored. If the published rules match the file, a stranger could read those tokens, or change a user's `householdId` or `lights`. This is read from code. It was not tried, and the published rules were not compared. It is true with or without this feature.
- The new rules must let a member write their own `status` and `lights`, let an admin delete both on removal, and still let the switch server read and write the Aqara session with the member's token.
- The switch list is loaded at sign-in. A change made at the wall does not show until a reload. The actions still send the target state.

## Open questions

Each has a proposed answer that the plan assumes.

1. Are the three actions and their light behavior right? Proposed: as in the table.
2. May "my lights" include shared lights, such as a hallway? Proposed: yes, only the ones you tick.
3. Should "Heading out" turn off shared lights when you are the last one home? Proposed: no. A hand-set status can be stale.
