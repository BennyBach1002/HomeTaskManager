# How the switch list reads Aqara traits

`listSwitches` in `IoT/aqara-switches.mjs` makes one `spec.query.trait` call for every field on a switch card. This page shows what that call asks for and how the code reads the answer. Read `aqara-api-reference.md` first for the request format.

## The trait model

A device has endpoints. An endpoint has functions. A function has traits. Four properties identify one trait: `deviceId`, `endpointId`, `functionCode` and `traitCode`. The app reads the traits below.

| Field on the switch card | `functionCode` | `traitCode` | `value` type |
| --- | --- | --- | --- |
| on or off | `Output` | `OnOff` | boolean |
| channel name | `EndpointLabel` | `EndpointName` | string |
| channel room name | `EndpointLabel` | `EndpointRoomName` | string |
| power in watts | `EnergyManagement` | `CurrentPower` | number |
| energy total in Wh | `EnergyManagement` | `CumulativeEnergyConsumption` | number |

## What one page load does

`listSwitches` makes these calls in this order.

1. `query.device.info` returns every device with `did`, `model`, `deviceName`, `positionId` and `state`. A `state` of 1 means online.
2. `query.position.info` runs twice, once for the homes and once per home for its rooms. It returns `positionId` and `positionName`. The server keeps the result for 5 minutes. The constant is `ROOM_CACHE_MS`.
3. `spec.query.qlinkmodel.config` runs once per distinct `model`. It lists a model's endpoints and traits, so the code knows which endpoints are switches and which endpoint reports power. The server keeps this for as long as the process lives. The cache is `layoutCache`.
4. `spec.query.trait` runs once with every trait the page needs.

Steps 1 to 3 cannot merge with step 4. The trait call needs the endpoint ids from step 3, and step 3 needs the model names from step 1.

## Why it was three trait calls, and why it is one now

The trait reads grew one feature at a time. On/off came first, then power, then channel names, then rooms. Each change added its own read next to the old one, so nothing ever combined them. The Aqara developer console showed `spec.query.trait` as the most called intent. That prompted the merge.

I measured the live account on 2026-11-23. The account has 11 switches on 7 devices and 5 models.

| Load | Before | After |
| --- | --- | --- |
| Cold | 11 calls | 9 calls |
| Warm | 4 calls | 2 calls |

A cold load starts with empty server caches. A warm load has the rooms and layouts cached.

The cold load is 1 device list, 2 position, 5 layout and 1 trait call. The warm load is 1 device list and 1 trait call. I worked out the warm numbers from the code. I did not measure them.

## The merged request

The code builds one `traits` list in this order. On/off comes first so that a split into chunks keeps the on/off traits together.

1. `Output.OnOff` for every switch endpoint.
2. `EndpointLabel.EndpointName` and `EndpointLabel.EndpointRoomName` for every switch endpoint.
3. `EnergyManagement.CurrentPower` and `EnergyManagement.CumulativeEnergyConsumption` for each device that reports power, on the endpoint the layout names.

The live request carried 43 traits and Aqara returned 38 rows. Example with made-up ids:

```json
{
  "intent": "spec.query.trait",
  "data": {
    "traits": [
      { "deviceId": "lumi.54ef44100000aaaa", "endpointId": 2, "functionCode": "Output", "traitCode": "OnOff" },
      { "deviceId": "lumi.54ef44100000aaaa", "endpointId": 2, "functionCode": "EndpointLabel", "traitCode": "EndpointName" },
      { "deviceId": "lumi.54ef44100000aaaa", "endpointId": 2, "functionCode": "EndpointLabel", "traitCode": "EndpointRoomName" },
      { "deviceId": "lumi.54ef44100000aaaa", "endpointId": 1, "functionCode": "EnergyManagement", "traitCode": "CurrentPower" },
      { "deviceId": "lumi.54ef44100000aaaa", "endpointId": 1, "functionCode": "EnergyManagement", "traitCode": "CumulativeEnergyConsumption" }
    ]
  }
}
```

The response mixes all the kinds in no useful order:

```json
{
  "data": [
    { "functionCode": "Output", "endpointId": 2, "deviceId": "lumi.54ef44100000aaaa", "traitCode": "OnOff", "value": true, "time": 1795430328360 },
    { "functionCode": "EndpointLabel", "endpointId": 2, "deviceId": "lumi.54ef44100000aaaa", "traitCode": "EndpointName", "value": "Den phong", "time": null },
    { "functionCode": "EnergyManagement", "endpointId": 1, "deviceId": "lumi.54ef44100000aaaa", "traitCode": "CurrentPower", "value": 66.688, "time": 1795444331582 }
  ]
}
```

## How the code sorts the rows

The code never relies on row order. It reads `functionCode` and `traitCode` on each row and stores the row's `value` in the matching field.

| Row | Goes to |
| --- | --- |
| `Output.OnOff`, boolean | `switch.on` |
| `EndpointLabel.EndpointName`, non-blank string | `switch.label` |
| `EndpointLabel.EndpointRoomName`, non-blank string | `switch.room`, only if the device's own room is empty |
| `EnergyManagement.CurrentPower`, number | `switch.currentPower` on every channel of that device |
| `EnergyManagement.CumulativeEnergyConsumption`, number | `switch.cumulativeEnergy` on every channel of that device |

## Rules learned from Aqara

- **Aqara drops what it cannot answer.** A trait a device does not support, or has no value for, is left out of `data`. The call does not fail. A missing row leaves the field `null`. The Hub M1S has no power endpoint in its layout, so the code does not ask it for power at all.
- **A call takes at most 50 traits.** The constant is `MAX_TRAITS_PER_QUERY`. `queryTraits` splits longer lists into chunks of 50. Each switch adds 3 traits and each power-reporting device adds 2. The live account sends 43 of the 50, so a few more switches reach the limit.
- **Power belongs to the device.** It is read once on one endpoint and copied to every channel.
- **The device's room wins.** The room from `query.position.info` is used first. The channel's `EndpointRoomName` only fills a gap.
- **`time` is `null` for labels.** Only the on/off and power rows carry a timestamp.

## What happens when the call fails

Channel names and power are optional, and a failed read must not hide the switches. If the combined read throws, the code retries once with the on/off traits only. If that also fails, the error goes to the caller. A token error has code 108 or 109. `listSwitches` rethrows it, because `withToken` refreshes the token and repeats the load.

A failed combined read costs one extra call. A normal load saves two calls.

## Toggling a switch

`setSwitch` makes two calls. It asks `query.device.info` for the one device, then sends `spec.write.trait` with `Output.OnOff`. It adds `spec.query.qlinkmodel.config` only when that model's layout is not cached.

## Add a field to the switch card

1. Run `aqara-traits.mjs`. It only reads. Find the trait in its output to get the trait's `functionCode` and `traitCode`.
2. Add the trait to the `traits` list in `listSwitches`, after the existing ones.
3. Add one branch to the row sorting in `listSwitches`, and a `null` default on the switch object.
4. Extend the fake client in `IoT/__tests__/aqara-switches.test.js` and keep the test that asserts a single `spec.query.trait` call.
5. Check the call count again. If the list can now pass 50 traits, the chunking splits it, and that costs one more call.

## How to measure the calls

Wrap the client so each call increments a counter by intent, run `listSwitches` twice, and print both counts. The first run is cold and the second is warm. Run it from the repo root with `node --env-file=.env`. The script only reads from Aqara.
