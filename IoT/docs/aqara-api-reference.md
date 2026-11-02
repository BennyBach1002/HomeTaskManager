# Aqara Open API v3.0 — reference notes

Source: Aqara developer console → API List → V3.0 API list (read 2026-10-30).
Condensed: auth, device and resource APIs in full; the rest as intent lists. Check the console for full return tables.

## Common request

- `POST https://open-<region>.aqara.com/v3.0/open/api` (we use `sg`; the console debugger defaults to Korea)
- Body: `{ "intent": "<intent>", "data": { ... } }`
- Headers: `Accesstoken` (not needed for the auth calls), `Appid`, `Keyid`, `Nonce` (random, unique per request), `Time` (ms), `Sign`, optional `Lang` (`en`/`zh`).
- Response: `{ code, message, msgDetails, requestId, result }`; `code 0` = success.

## Authorization

| Intent | Notes |
| --- | --- |
| `config.auth.getAuthCode` | `account`, `accountType` (0 Aqara account, 1 project auth, 2 virtual account), `accessTokenValidity` (default `7d`; Aqara-account mode `accountType` 0: 1–24h or 1–30d only; 1–10y is for virtual accounts). Code valid 10 minutes. |
| `config.auth.getToken` | `authCode`, `account`, `accountType` → `accessToken`, `refreshToken`, `openId`, `expiresIn`. |
| `config.auth.refreshToken` | `refreshToken` → new tokens. **refreshToken validity = access token validity + 30 days**, so refresh before it lapses. |
| `config.auth.createAccount` | Virtual account mode only. |

## Devices

| Intent | Params | Notes |
| --- | --- | --- |
| `query.device.info` | `dids[]` (≤100), `positionId`, `pageNum`, `pageSize` | Basic info: did, position, `state` (1 = online), firmware, time zone. |
| `query.device.subInfo` | `did` (gateway) | Sub-devices under a gateway. |
| `config.device.name` | `did`, `name` | Rename. |
| `config.device.position` | `dids[]`, `positionId` | Move. |
| `write.device.unbind` | `did` | Unbind gateway or sub-device. |
| `write.device.openConnect` / `closeConnect` | `did` | Hub add-sub-device mode on/off. |
| `query.device.bindKey` | `positionId`, `connectType` | Add-Hub flow (needs app SDK). |
| `query.position.supportGateway` | `positionId`, `model`, paging | Gateways that support a sub-device model. |

## Resources (readable values and controls)

A resource ID looks like `4.1.85`. `access`: 0 readable, 1 writable, 2 both.

| Intent | Params | Notes |
| --- | --- | --- |
| `query.resource.info` | `model`, optional `resourceId` | Resource definitions for a model (name, min/max, access, enums). Empty `resourceId` returns all. **Returned `[]` for our two models.** |
| `query.resource.name` | `subjectIds[]` | Resource IDs and names per device id. Not tried yet. |
| `query.resource.value` | `resources: [{ subjectId, resourceIds[] }]` | Current value. Empty `resourceIds` = all open resources. **Returns code 302 for our devices.** |
| `write.resource.device` | `data: [{ subjectId, resources: [{ resourceId, value }] }]` | Control a device, e.g. smart plug on = `4.1.85` → `1`. Note `data` is an array. |
| `fetch.resource.history` | `subjectId`, `resourceIds[]`, `startTime`, `endTime`, `size` (≤300), `scanId` | Only the last 7 days. |
| `fetch.resource.statistics` | `resources`, `dimension` (30m…month), `startTime`, `aggrTypes` | Min/max/avg etc., last half year. |
| `config.resource.subscribe` | `resources: [{ subjectId, resourceIds[], attach }]` | **Needed for message push**: only subscribed resources are pushed. |
| `config.resource.unsubscribe` | same shape | |
| `query.push.errorMsg` | `appId`, `openId`, `msgType`, time range, `scanId` | Failed push messages, last 12 h. |

## Other groups (intents only)

- Position: `config.position.create|update|delete|timeZone`, `query.position.info|detail`
- Infrared: `query.ir.categories|brands|match|info|list|acState|functions|keys|learnResult`, `config.ir.create|update|custom`, `write.ir.click|startLearn|cancelLearn`
- Firmware: `query.ota.firmware`, `write.ota.upgrade`, `query.ota.upgrade`
- Linkage (automations): `query.ifttt.action`, `config.linkage.create|update|delete|enable`, `query.linkage.listBySubjectId|listByPositionId`
- Scenes: `config.scene.create|update|delete|run`, `query.scene.detail|listBySubjectId|listByPositionId`
- Multiple-conditions: `config.event.delete`, `query.event.detail|listBySubjectId|listByPositionId`
- App SDK: `config.app.init`, `config.app.tokenExpire`

## Our devices

| Name | did | Model |
| --- | --- | --- |
| Hub M1S | `lumi1.54ef4424ba8a` | `lumi.gateway.acn01` |
| H1 switch | `lumi.54ef441000659d09` | `lumi.switch.b1nc01` (parent: the hub) |

## Error codes (Document Center → Error Code)

Docs site: https://opendoc.aqara.cn/en/ (Document Center link in the console). Code → message:
100 Timeout · 101 Invalid data package · 102 Data package altered · 104 Server busy · 105 Data package expired · **106 Invalid sign** · **107 Illegal appKey** · **108 Token has expired** · **109 Token is absence** · **302 Params error** · 303 Request params type error · 304 Request method not support · 305 Header params error · 306 Request path not open · 811/816/2003 AuthCode incorrect · 817 AuthCode sent too often · 820 AuthCode invalid · 1003 Resource attr illegal · 1004 Resource value illegal · 1006 Subject type not support · 1007 Resource write not support · 1008 Resource attr not exist.

## Trait API (newer Device Function Interface)

Model: device → endpoints (`endpointId`) → functions (`functionCode`) → traits (`traitCode`, readable/writable/subscribable).

| Intent | Params | Notes |
| --- | --- | --- |
| `spec.query.qlinkmodel.config` | `models[]` (≤5) | Trait layout of **non-Matter** models (our `lumi.*` devices). |
| `spec.query.specdevice.config` | `dids[]` (≤10) | Matter devices only (model prefix `aqara.matter.`). |
| `spec.query.trait` | `traits: [{ deviceId, endpointId, functionCode, traitCode }]` (≤50) | Read trait values. |
| `spec.write.trait` | `traits: [{ deviceId, endpointId, functionCode, traitCode, value }]` | Control, e.g. `endpointId 3, Output, OnOff, false`. |

## Resolved: old resource API

`query.resource.info` returns `[]` and `query.resource.value` returns 302 (Params error) for our models (non-Matter switches), even with valid IDs. The trait API above works for them and is what the app uses. The resource API is not needed.

## Known limits and next step

State is read when the page loads and after each toggle. Changes made elsewhere (the Aqara app, the physical button) do not appear until a reload. The planned fix is Aqara message push (`spec.config.trait.subscribe`, HTTP push) received by a Cloud Function that writes to Firestore, with the UI listening via `onSnapshot`.
