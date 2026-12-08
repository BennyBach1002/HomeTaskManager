# Plan: set status and lights from home Wi-Fi with iOS Shortcuts

Status: proposed on 2026-11-30. Nothing is built.

## What changes

When your iPhone joins the home Wi-Fi, your status becomes Home and your lights turn on. When you leave, your status becomes Away and your lights turn off. The app does not need to be open.

"Lights to online" is read here as "turn my lights on".

## How it works

```
iPhone automation (join home Wi-Fi)
  -> POST /api/presence  { "event": "arrive" }   Authorization: Bearer <personal key>
       1. key -> uid
       2. act as that user
       3. skip if nothing should change
       4. write users/{uid}.status
       5. switch users/{uid}.lights through the existing Aqara service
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

// Server env: PRESENCE_KEYS = "<sha256 of key>:<uid>,..." (one entry per phone)
// Server env: FIREBASE_SERVICE_ACCOUNT = service account JSON
```

`from` lists the current statuses an event may change. `null` means no status yet. Any other status returns `{ "applied": false }` and touches nothing.

This rule matters because a phone joins the same Wi-Fi many times a day, for example after a router restart. Without it, a reconnect at night would change Sleeping to Home and turn the lights on.

## Sign-in for a phone (decide this first)

The current `/api` routes need a Firebase ID token, which expires after one hour. A shortcut cannot keep one.

| Option | How | Cost |
| --- | --- | --- |
| A. Personal key plus service account (recommended) | The shortcut holds a random key. The server maps it to a uid, signs a Firebase custom token for that uid, and exchanges it for a normal ID token. | The service account key is a new, very powerful server secret |
| B. Refresh token in the shortcut | The shortcut gets its own ID token and writes Firestore directly | No new endpoint, but each phone holds full access to its account |

With A, a leaked phone key can only send `arrive` or `leave` for one person. After the exchange, the existing Firestore and Aqara code runs unchanged with that user's permissions. Revoke a key by removing its entry from `PRESENCE_KEYS` and redeploying.

Environment variables are enough for five people. A key screen in the app is not in this plan.

## PRs and order

```
Step 0 (phone test, no code)
main -> PR 1 (endpoint, status) -> PR 2 (lights)
quick actions PR C (users/{uid}.lights) ----/
```

| PR | Change | Waits for | Operator review before merge |
| --- | --- | --- | --- |
| 1 | `/api/presence` sets status | Step 0, option A approved | Yes, new way to sign in |
| 2 | The same call switches your lights | PR 1, [quick actions](quick-actions-plan.md) PR C | Yes, switches real devices |

PR C of the quick actions plan waits for its PR B and for published database rules.

## Step 0: test the phone first

No code. This can end the plan early.

- [ ] In Shortcuts, add a Wi-Fi automation for the home network whose only action is Show Notification. Set it to run without asking.
- [ ] Lock the phone, leave Wi-Fi range, and return three times. Pass: three notifications.
- [ ] Add a second automation with the Location trigger "Leave" for the home address. Walk out once. Pass: one notification.
- [ ] Check that "Get Contents of URL" lets you set a method, a header, and a JSON body.
- [ ] Note the iOS version, and whether the Wi-Fi trigger offers a disconnect choice.

Use Location "Leave" for leaving. A weak Wi-Fi signal at home must not count as leaving, because the next rejoin would turn the lights on.

## PR 1: endpoint that sets status

- [ ] Depends on: step 0 passed, option A approved.
- [ ] Files: `api/presence/index.js`, `api/presence/_presence-api.mjs`, `api/presence/_vite-plugin.mjs`, `vite.config.js`, tests, `HOW-THIS-APP-WORKS.md`, and `.env.example` (names only, ask first).
- [ ] Change: accept `POST` with a known event and key. Reuse `ROUTINES` and `validateStatus`. Sign the custom token with `node:crypto`, so there is no new dependency.
- [ ] Result: one request sets your status, and open Home screens update without a reload.
- [ ] Errors: wrong key 401, unknown event 400, missing env 503. No log line contains a key or token.
- [ ] Unit: every status against both events, wrong key, unknown event, missing env, failed Firestore write.
- [ ] Live: send `arrive` twice with `curl` to the dev server. The first applies, the second does not. Restore your status and note.
- [ ] Perf: the app bundle does not change. A deployed request finishes in under 5 seconds, measured 5 times.

The owner does these by hand: create the service account key, generate each personal key, and add both variables in Vercel.

## PR 2: switch your lights

- [ ] Depends on: PR 1, quick actions PR C.
- [ ] Files: `api/presence/_presence-api.mjs`, `src/services/routines/routines.js`, tests, `HOW-THIS-APP-WORKS.md`.
- [ ] Change: after the status write, switch each id in `users/{uid}.lights` to the routine's `lightsOn`, one at a time, with `createSwitchService` and `createFirestoreStore`.
- [ ] Result: arriving turns on exactly your ticked switches. The reply counts done and failed.
- [ ] Failure: a failed light does not stop the others or undo the status. A repeat event is skipped, so use the "I'm home" button to retry.
- [ ] Unit: no lights ticked, one failure among several, a ticked switch that no longer exists, a skipped event switches nothing.
- [ ] Live: with the owner watching, tick one safe light, send `leave` then `arrive`, and check the lamp. Restore the light, ticks, and status.
- [ ] Perf: a deployed request with 3 lights finishes in under 10 seconds.

## Phone setup (after PR 1 is deployed)

1. Make a shortcut "Home presence" that takes `arrive` or `leave` as input.
2. Add "Get Contents of URL": `POST https://<your app>/api/presence`, header `Authorization: Bearer <key>`, JSON body `{ "event": <input> }`.
3. Show a notification only when the reply has an error or a failed light.
4. Point the Wi-Fi automation at it with `arrive`, and the Location "Leave" automation with `leave`.

Each member uses their own key. Do not share a shortcut that still contains a key.

## Checks for every PR

- [ ] `npm test`, `npm run lint`, and `npm run build` pass.

## Risks

- Apple's guide lists Wi-Fi and Leave as able to run while locked ([Add automations](https://support.apple.com/guide/shortcuts/add-automations-apdfbdbd7123/ios)). Users report Wi-Fi automations failing on iOS 26 ([thread](https://discussions.apple.com/thread/256239940)). Step 0 settles it for your phones.
- A missed `leave` keeps you Home, so the next `arrive` is skipped. Fix it with the "Heading out" button.
- Anyone Home who changes their own status to Away will have lights turn on at the next Wi-Fi rejoin.
- `src/firebase.rule` allows anyone to read and write the database. This plan does not cause that, but `status` and `lights` are exposed until rules are published.

## Not in this plan

- Android phones.
- Turning off shared lights when the last person leaves.
- A lights-only shortcut through Apple Home. If your switches are already in Apple Home, Shortcuts can switch them with no code, but the app status would still need PR 1, and the "my lights" list would live on each phone.

## Open questions

Each has a proposed answer that the plan assumes.

1. May the server hold a Firebase service account key? Proposed: yes, as a Vercel secret.
2. Should arriving turn lights on in daytime too? Proposed: yes. To limit it, add a time condition to the phone automation, though that also skips the status.
3. Every member, or only you? Proposed: any member who adds a key.
