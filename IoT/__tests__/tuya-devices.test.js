import { createHash, createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { listTuyaDevices } from "../tuya-devices.mjs";

const reply = (body) => ({ json: async () => body });
const ok = (result) => reply({ success: true, result });

afterEach(() => vi.unstubAllGlobals());

describe("listTuyaDevices", () => {
  it("signs each request and follows every page", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(ok({ access_token: "tok" }))
      .mockResolvedValueOnce(ok({ devices: [{ id: "a" }], has_more: true, last_row_key: "k1" }))
      .mockResolvedValueOnce(ok({ devices: [{ id: "b" }], has_more: false }));
    vi.stubGlobal("fetch", fetch);

    const devices = await listTuyaDevices({ accessId: "id", accessSecret: "secret" });

    expect(devices.map((d) => d.id)).toEqual(["a", "b"]);
    const [url, { headers }] = fetch.mock.calls[2];
    const path = "/v1.0/iot-01/associated-users/devices?last_row_key=k1&size=50";
    expect(url).toBe(`https://openapi-sg.iotbing.com${path}`);
    const emptyHash = createHash("sha256").update("").digest("hex");
    const signed = `idtok${headers.t}GET\n${emptyHash}\n\n${path}`;
    expect(headers.sign).toBe(createHmac("sha256", "secret").update(signed).digest("hex").toUpperCase());
  });

  it("throws Tuya's error instead of returning an empty list", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply({ success: false, code: 1004, msg: "sign invalid" })));
    await expect(listTuyaDevices({ accessId: "id", accessSecret: "bad" })).rejects.toThrow("1004");
  });
});
