# Plan: quick actions (routines)

Status: proposed on 2026-11-30. Nothing is built.

## What changes

Home gets a card of one-tap actions. "I'm home" sets your status to Home and turns on your lights. "Going to sleep" sets Sleeping and turns them off.

## What these are called

| Name | Meaning | Used by |
| --- | --- | --- |
| Scene | One tap puts several devices into fixed states | Aqara, Apple Home, SmartThings |
| Routine | One tap or phrase runs several steps, including ones that are not devices | Google Home, Alexa |
| Automation | The same steps, started by a trigger such as a time or arriving home | All of them |

This feature is a **routine**, because it changes your status as well as lights. The card title is "Quick actions". Starting a routine by itself would make it an automation, which is not in this plan.

## Actions

| Action | Status | My lights |
| --- | --- | --- |
| I'm home | `home` | On |
| Going to sleep | `sleeping` | Off |
| Heading out | `away` | Off |

The three live in one table in code, so a fourth is one new row.

## How it runs

The app runs the steps itself, using what it already has: `updateMyStatus` and the `toggleAqaraSwitch` thunk.

1. Set the status. Do not wait for it, as the picker already does.
2. Set each of your lights to the target state, one at a time. Each call names the target (`on: true` or `false`), so repeating it is safe.
3. Report the result, for example "2 of 3 lights on". One failed light does not stop the others or undo the status.

Aqara scenes (`config.scene.run`) are the other way to do this. They are not chosen: the server would need new routes, each person's scenes would be built in the Aqara app, and the status step would still live here.

## Which lights are "mine"

You tick them once, grouped by the room that the Aqara app already reports. Stored as `users/{uid}.lights = ["did:endpointId", ...]`.

Matching a room name to a person automatically is not chosen. The app lists switches, and a switch in your room may power a heater or a fan.

## Landing order

```
status work (uncommitted) -> PR A (actions, status only) -> PR B (my lights)
```

| PR | Change | Waits for | Operator review before merge |
| --- | --- | --- | --- |
| A | Quick actions card that sets status | The status PR | Yes, new interaction |
| B | "My lights" picker, and actions switch them | PR A | Yes, it switches real devices |

## PR A: actions set status

- [ ] Depends on: the status work being committed.
- [ ] Files: `src/services/routines/routines.js` (new, the table), `src/pages/home/QuickActionsCard.jsx` (new), `src/pages/home/HomePage.jsx`, the locale files, `HOW-THIS-APP-WORKS.md`, tests.
- [ ] Change: three buttons below the family status card.
- [ ] Result: one tap sets your status, and your family card updates.
- [ ] Unit: each action sets its status, and a rejected save shows an error.
- [ ] Live: tap each action, check your card, then restore your status.
- [ ] Perf: the build adds at most 2 kB gzip over its base. This is a proposed budget.

## PR B: actions switch your lights

- [ ] Depends on: PR A.
- [ ] Files: `src/services/firebase/users.js`, `households.js`, `index.js`, `src/services/routines/routines.js`, `src/pages/home/MyLightsDialog.jsx` (new), `QuickActionsCard.jsx`, the locale files, `HOW-THIS-APP-WORKS.md`, tests. Removing a member also deletes `lights`.
- [ ] Change: add the picker and the light steps.
- [ ] States: while switches load, the actions are disabled with a note. If Aqara fails, the status still sets and the card says the lights did not change. With no lights ticked, the card offers "Choose my lights".
- [ ] Result: "I'm home" turns on exactly the ticked switches.
- [ ] Unit: the right ids and target state, one failure among several, an offline switch, no lights chosen, Aqara not loaded.
- [ ] Live: with the owner watching, tick one safe light, run on and off, and check the real lamp. Restore its original state.
- [ ] Perf: the build adds at most 3 kB gzip over its base. This is a proposed budget.

## Checks for every PR

- [ ] `npm test`, `npm run lint`, and `npm run build` pass.
- [ ] The `verify-homemanager` skill passes in the browser pane with no new console errors.

## Risks

- **Switch control is probably open to outsiders today.** `src/firebase.rule` lets anyone write any user record. The switch API trusts the `householdId` on the caller's record. So anyone who can create an account in this Firebase project could set that field and switch your devices. This is read from the code and the rules file. It was not tried, and the deployed rules were not compared. Publish stricter rules before PR B.
- The `firebase.md` rules draft must also let a member write their own `lights`.
- The actions work only while the app is open and the phone is online.
- The switch list is loaded at sign-in. A change made at the wall does not show until a reload, but the actions still send the target state.

## Open questions

1. Are the three actions and their light behavior right?
2. Should "I'm home" also turn on shared lights, such as a hallway? Proposed: only the ones you tick, which may include shared ones.
3. Should "Heading out" turn off shared lights when you are the last one home? Proposed: no. A hand-set status can be stale.
