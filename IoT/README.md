# IoT (Aqara)

Everything for the Aqara smart-home integration lives in this folder.

## Notes

- Region: Singapore (`sg`). The API address is `https://open-sg.aqara.com/v3.0/open/api`.
- Auth mode: Aqara account authorization (user links their own Aqara account).
- AppId, KeyId and AppKey are project credentials. **AppKey is secret.** Never commit it or put it in client code.
- Each user has an `openId`, `accessToken`, `refreshToken`; devices are identified by `did`.

## Files

- `aqara-setup.mjs` is a one-off script. It authorizes an Aqara account and prints `openId` and device DIDs.

## Run the setup script

```powershell
$env:AQARA_APP_ID = "..."
$env:AQARA_KEY_ID = "..."
$env:AQARA_APP_KEY = "..."
node --env-file=.env IoT/aqara-setup.mjs
```

Optional: `AQARA_REGION` (default `sg`), `AQARA_ACCOUNT`.

- `aqara-client.mjs` is a shared helper. It signs each request and makes the API call. The scripts use it.
- `aqara-resources.mjs` lists each device's resources and current values. It needs `AQARA_ACCESS_TOKEN` set in the terminal.

```powershell
$env:AQARA_ACCESS_TOKEN = "<token printed by aqara-setup.mjs>"
node --env-file=.env IoT/aqara-resources.mjs
```

## Check scripts (read only)

Each one uses the local Aqara session (`IoT/.aqara-session.json`, or `AQARA_ACCESS_TOKEN` and `AQARA_REFRESH_TOKEN` in the environment) and prints a table. None of them changes a device.

```powershell
node --env-file=.env IoT/aqara-switches-check.mjs   # every on/off switch: name, channel, online, on, power
node --env-file=.env IoT/aqara-rooms-check.mjs      # every room, how many devices it holds, and which device is in which room
node --env-file=.env IoT/aqara-traits.mjs           # each device's traits and current values
```

If a token has expired, run `aqara-switches-check.mjs` first. It refreshes the session.

`aqara-subscribe.mjs` is a one-off setup step, not a check. It subscribes every on/off switch to Aqara message push. It is safe to run again.

```powershell
node --env-file=.env IoT/aqara-subscribe.mjs
```

## Modules used by the app

- `aqara-api.mjs` is the `/api/aqara/*` handler. The Vite dev middleware (`aqara-vite-plugin.mjs`) and the Vercel functions in `api/aqara/` both use it. It checks the caller's Firebase sign-in token first.
- `aqara-switches.mjs` lists and toggles switches. It also reads each channel's name and each device's room from Aqara.
- `docs/aqara-trait-calls.md` explains the Aqara calls one page load makes.
- `aqara-session.mjs` keeps the session in a local file or in the environment. `aqara-firestore.mjs` keeps it in Firestore at `households/{householdId}/apis/aqara`.
- Tests are in `IoT/__tests__/` and run with `npm test`.

## Tuya

`tuya-devices.mjs` exports `listTuyaDevices()`, which returns every device in the Tuya Smart / Smart Life accounts linked to our cloud project. It is server-side only, and the raw records include `local_key`, a device secret, so don't send them to the browser.

Setup, once:

1. At [platform.tuya.com](https://platform.tuya.com), create a Cloud project in the data center that matches the app account.
2. In the project, open Devices, then Link App Account, and scan the QR code with the Tuya Smart or Smart Life app.
3. Add `TUYA_ACCESS_ID`, `TUYA_ACCESS_SECRET` and `TUYA_REGION` (`sg` default, or `cn`, `us`, `eu`, `in`) to `.env`.

```powershell
node --env-file=.env IoT/tuya-devices.mjs
```

### AC control on the Smart home page

`tuya-api.mjs` serves `/api/tuya/ac` (dev middleware and `api/tuya/ac.js`). It controls the air conditioners added to the Tuya infrared remote. It also needs:

- the **IR Control Hub Open Service** authorized for the cloud project (platform.tuya.com, the project, Service API);
- `TUYA_HOUSEHOLD_ID`, the Firestore id of our household. Only its members can use the endpoint;
- the four `TUYA_` variables in Vercel too, for the deployed app.
