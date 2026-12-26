import { describe, expect, it, vi } from "vitest";
import { listAcs, sendAcCommand } from "../tuya-api.mjs";

const request = vi.fn(async (method, path) => {
  if (path.includes("associated-users")) {
    return { devices: [{ id: "h", category: "wsdykq", online: true }, { id: "r", category: "infrared_ac" }] };
  }
  if (path.endsWith("/remotes")) return [{ remote_id: "r" }];
  if (path.endsWith("/status")) return { power: "1", mode: "0", temp: "25", wind: "0" };
  if (path.endsWith("/shadow/properties")) {
    return { properties: [{ code: "temp_current", value: 303 }, { code: "humidity_value", value: 36 }] };
  }
  return method === "POST";
});

describe("listAcs", () => {
  it("adds the hub's room temperature and humidity", async () => {
    expect((await listAcs(request))[0]).toMatchObject({ roomTemp: 30.3, humidity: 36 });
  });
});

describe("sendAcCommand", () => {
  it("posts to the hub that holds the AC", async () => {
    await sendAcCommand(request, { id: "r", code: "temp", value: 26 });
    expect(request).toHaveBeenLastCalledWith("POST", "/v2.0/infrareds/h/air-conditioners/r/command", {
      code: "temp",
      value: 26,
    });
  });

  it("rejects values out of range and unknown devices", async () => {
    await expect(sendAcCommand(request, { id: "r", code: "temp", value: 40 })).rejects.toThrow("out of range");
    await expect(sendAcCommand(request, { id: "r", code: "toString", value: 1 })).rejects.toThrow("Unknown");
    await expect(sendAcCommand(request, { id: "x", code: "power", value: 1 })).rejects.toThrow("No such");
  });
});
