# IoT (Aqara)

Everything for the Aqara smart-home integration lives in this folder.

## Notes

- Region: Singapore (`sg`) → `https://open-sg.aqara.com/v3.0/open/api`
- Auth mode: Aqara account authorization (user links their own Aqara account).
- AppId / KeyId / AppKey are project credentials. **AppKey is secret**: never commit it or put it in client code.
- Each user has an `openId`, `accessToken`, `refreshToken`; devices are identified by `did`.

## Files

- `aqara-setup.mjs` — one-off script: authorizes an Aqara account, prints `openId` and device DIDs.

## Run the setup script

```powershell
$env:AQARA_APP_ID = "..."
$env:AQARA_KEY_ID = "..."
$env:AQARA_APP_KEY = "..."
node --env-file=.env IoT/aqara-setup.mjs
```

Optional: `AQARA_REGION` (default `sg`), `AQARA_ACCOUNT`.

- `aqara-client.mjs` — shared helper (request signing + API call) used by the scripts.
- `aqara-resources.mjs` — lists each device's resources and current values. Needs `AQARA_ACCESS_TOKEN` set in the terminal.

```powershell
$env:AQARA_ACCESS_TOKEN = "<token printed by aqara-setup.mjs>"
node --env-file=.env IoT/aqara-resources.mjs
```
