# Plan: set status and lights from home Wi-Fi with iOS Shortcuts

Status: proposed on 2026-11-30, notification step added and moved to a Firebase function on 2026-12-16. PR 1 and PR 2 are built together on `feat/wifi-presence`, and `leave` also tells the others. PR 3 is not built.

## What changes

When your iPhone joins the home Wi-Fi, your status becomes Home, every other member is told, and your lights turn on. When you leave, your status becomes Away and your lights turn off. The app does not need to be open.

"Lights to online" is read here as "turn my lights on".

## How it works

```
iPhone automation (join home Wi-Fi)
  -> POST <presence function URL>  { "event": "arrive" }   Authorization: Bearer <personal key>
       1. key -> uid
       2. read that user with the Admin SDK
       3. skip if nothing should change
       4. write users/{uid}.status
       5. on arrive, add a member_home item to every other member's inbox
       6. switch users/{uid}.lights through the existing /api/aqara routes
  <- { "applied": true, "status": "home", "lights": { "done": 2, "failed": 0 } }
```

A web app cannot read the Wi-Fi name, so the phone detects it and the server does the work.

## Data shape

```js
// POST body. The only two events, mapped onto the existing ROUTINES table.
const PRESENCE_EVENTS = {
  arrive: { routine: "arrive", from: [null, "away"] },
  leave: { routine: "leave", from: [null, "home", "busy", "sleeping"] },
};

// Function secret: PRESENCE_KEYS = "<sha256 of key>:<uid>,..." (one entry per phone)
```

`from` lists the current statuses an event may change. `null` means no status yet. Any other status returns `{ "applied": false }` and touches nothing.

This rule matters because a phone joins the same Wi-Fi many times a day, for example after a router restart. Without it, a reconnect at night would change Sleeping to Home and turn the lights on.

## Sign-in for a phone

The current `/api` routes need a Firebase ID token, which expires after one hour. A shortcut cannot keep one.

Decided on 2026-12-16: the shortcut holds a random personal key and calls a Firebase HTTPS function. The function has database access through its own runtime identity, so no service account key is created or stored. An HTTPS function is not a database trigger, so the `asia-southeast3` limit does not apply.

The function skips `src/firebase.rule`. Its code must limit itself: the uid comes only from the key, it writes only that user's `status` and the household's inbox items, and a user with no household changes nothing. A leaked phone key can only send `arrive` or `leave` for one person. Revoke it by removing its entry from `PRESENCE_KEYS` and deploying again.

## PRs and order

```
Step 0 (phone test, no code)
main -> PR 1 (endpoint, status) -> PR 2 (tell the others) -> PR 3 (lights)
quick actions PR C (users/{uid}.lights) -----------------------/
```

| PR | Change | Waits for | Operator review before merge |
| --- | --- | --- | --- |
| 1 | The presence function sets status | Step 0 | Yes, new way to sign in |
| 2 | The same call tells the other members | PR 1 | Yes, sends alerts to everyone |
| 3 | The same call switches your lights | PR 2, [quick actions](quick-actions-plan.md) PR C | Yes, switches real devices |

## Step 0: test the phone first

No code. This can end the plan early.

- [ ] In Shortcuts, add a Wi-Fi automation for the home network whose only action is Show Notification. Set it to run without asking.
- [ ] Lock the phone, leave Wi-Fi range, and return three times. Pass: three notifications.
- [ ] Add a second automation with the Location trigger "Leave" for the home address. Walk out once. Pass: one notification.
- [ ] Check that "Get Contents of URL" lets you set a method, a header, and a JSON body.
- [ ] Note the iOS version, and whether the Wi-Fi trigger offers a disconnect choice.

Use Location "Leave" for leaving. A weak Wi-Fi signal at home must not count as leaving, because the next rejoin would turn the lights on.

## PR 1: function that sets status

- [ ] Depends on: step 0 passed.
- [ ] Files: `functions/presence.js` (new), `functions/index.js`, `functions/__tests__/presence.test.js` (new), `HOW-THIS-APP-WORKS.md`.
- [ ] Change: an `onRequest` function in `asia-southeast1` that accepts `POST` with a known event and key, with `PRESENCE_KEYS` as a function secret. Only `functions/` is deployed, so copy the two events and their statuses, and add a test that compares them with `ROUTINES`, as `push.js` does with its titles.
- [ ] Result: one request sets your status, and open Home screens update without a reload.
- [ ] Errors: wrong key 401, unknown event 400, missing secret 503. No log line contains a key.
- [ ] Unit: every status against both events, wrong key, unknown event, missing secret, no household, failed Firestore write.
- [ ] Live: after deploying, send `arrive` twice with `curl`. The first applies, the second does not. Restore your status and note.

The owner does these by hand: generate each personal key, set the secret with `firebase functions:secrets:set PRESENCE_KEYS`, and deploy.

## PR 2: tell the other members

- [ ] Depends on: PR 1.
- [ ] Files: `functions/presence.js`, `functions/push.js`, `src/services/notifications/notificationText.js`, `src/services/firebase/notifications.js` (icon), the locale files, `HOW-THIS-APP-WORKS.md`, tests.
- [ ] Change: after an applied `arrive`, write one `member_home` notification to each other member of the household. `taskTitle` holds the arriving member's name, so the inbox and the alert show it with no new field. No `taskId`, so tapping the alert opens Home.
- [ ] Result: the other phones say who is home, within about a minute (the send function runs every minute).
- [ ] No repeats: a second `arrive` is skipped by the status rule, so nobody is told twice.
- [ ] Unit: several members, only one member, a skipped event, `leave`, one failed write.
- [ ] Live: send `arrive` with `curl`, check a second phone, then delete the test items.
- [ ] Deploy: `functions/` must be deployed again for the new alert title.

## PR 3: switch your lights

- [ ] Depends on: PR 2, quick actions PR C.
- [ ] Files: `functions/presence.js`, tests, `HOW-THIS-APP-WORKS.md`.
- [ ] Change: after the status write, switch each id in `users/{uid}.lights` to the routine's `lightsOn`, one at a time, through `/api/aqara/switches` on Vercel. That route needs the member's ID token, so the function makes a custom token and exchanges it for one. This needs the Service Account Token Creator role on the function's runtime account.
- [ ] Result: arriving turns on exactly your ticked switches. The reply counts done and failed.
- [ ] Failure: a failed light does not stop the others or undo the status. A repeat event is skipped, so use the "I'm home" button to retry.
- [ ] Unit: no lights ticked, one failure among several, a ticked switch that no longer exists, a skipped event switches nothing.
- [ ] Live: with the owner watching, tick one safe light, send `leave` then `arrive`, and check the lamp. Restore the light, ticks, and status.
- [ ] Perf: a deployed request with 3 lights finishes in under 10 seconds.

## Phone setup (after PR 1 is deployed)

1. Make a shortcut "Home presence" that takes `arrive` or `leave` as input.
2. Add "Get Contents of URL": `POST <presence function URL>`, header `Authorization: Bearer <key>`, JSON body `{ "event": <input> }`.
3. Show a notification only when the reply has an error or a failed light.
4. Point the Wi-Fi automation at it with `arrive`, and the Location "Leave" automation with `leave`.

Each member uses their own key. Do not share a shortcut that still contains a key.

## Checks for every PR

- [ ] `npm test`, `npm run lint`, and `npm run build` pass.

## Risks

- Apple's guide lists Wi-Fi and Leave as able to run while locked ([Add automations](https://support.apple.com/guide/shortcuts/add-automations-apdfbdbd7123/ios)). Users report Wi-Fi automations failing on iOS 26 ([thread](https://discussions.apple.com/thread/256239940)). Step 0 settles it for your phones.
- A missed `leave` keeps you Home, so the next `arrive` is skipped. Fix it with the "Heading out" button.
- Anyone Home who changes their own status to Away will have lights turn on at the next Wi-Fi rejoin.
- The inbox keeps 15 items, so frequent arrivals push older task notices out.

## Not in this plan

- Android phones.
- Turning off shared lights when the last person leaves.
- A lights-only shortcut through Apple Home. If your switches are already in Apple Home, Shortcuts can switch them with no code, but the app status would still need PR 1, and the "my lights" list would live on each phone.

## Open questions

Each has a proposed answer that the plan assumes.

1. Should arriving turn lights on in daytime too? Proposed: yes. To limit it, add a time condition to the phone automation, though that also skips the status.
2. Every member, or only you? Proposed: any member who adds a key.
