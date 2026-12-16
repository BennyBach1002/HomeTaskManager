import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const firestore = vi.hoisted(() => ({
  doc: vi.fn((_db, ...path) => path.join("/")),
  setDoc: vi.fn(async () => {}),
  deleteDoc: vi.fn(async () => {}),
  serverTimestamp: () => "server-time",
}));
const messaging = vi.hoisted(() => ({
  getMessaging: vi.fn(() => ({})),
  getToken: vi.fn(async () => "device-token"),
  isSupported: vi.fn(async () => true),
}));
vi.mock("firebase/firestore", () => firestore);
vi.mock("firebase/messaging", () => messaging);
vi.mock("../client", () => ({ db: {}, firebaseApp: {} }));

import { disablePush, enablePush, getPushState, refreshPush } from "../push";

const unsubscribe = vi.fn(async () => true);
const worker = { pushManager: { getSubscription: async () => ({ unsubscribe }) } };

function stubBrowser({ permission = "default", userAgent = "Android", standalone } = {}) {
  vi.stubGlobal("Notification", {
    permission,
    requestPermission: vi.fn(async () => {
      Notification.permission = "granted";
      return "granted";
    }),
  });
  vi.stubGlobal("PushManager", class {});
  vi.stubGlobal("navigator", {
    userAgent,
    standalone,
    serviceWorker: {
      register: vi.fn(async () => worker),
      ready: Promise.resolve(worker),
      getRegistration: async () => worker,
    },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  vi.stubEnv("VITE_FIREBASE_VAPID_KEY", "public-key");
  stubBrowser();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("getPushState", () => {
  it("asks an iPhone user to add the app to the Home Screen first", () => {
    stubBrowser({ userAgent: "iPhone" });
    expect(getPushState("u1")).toBe("needsInstall");
  });

  it("offers alerts on an installed iPhone app", () => {
    stubBrowser({ userAgent: "iPhone", standalone: true });
    expect(getPushState("u1")).toBe("off");
  });

  it("reports a browser without push", () => {
    vi.unstubAllGlobals();
    vi.stubGlobal("navigator", { userAgent: "Android" });
    expect(getPushState("u1")).toBe("unsupported");
  });

  it("reports a missing key and a blocked permission", () => {
    vi.stubEnv("VITE_FIREBASE_VAPID_KEY", "");
    expect(getPushState("u1")).toBe("notConfigured");
    vi.stubEnv("VITE_FIREBASE_VAPID_KEY", "public-key");
    stubBrowser({ permission: "denied" });
    expect(getPushState("u1")).toBe("blocked");
  });
});

describe("enablePush", () => {
  it("saves one token document however often it runs", async () => {
    await expect(enablePush("u1", "vi")).resolves.toBe("on");
    await enablePush("u1", "vi");

    const paths = firestore.setDoc.mock.calls.map(([path]) => path);
    expect(paths[0]).toMatch(/^users\/u1\/pushTokens\/[0-9a-f]{64}$/);
    expect(paths[1]).toBe(paths[0]);
    expect(firestore.setDoc.mock.calls[0][1]).toEqual({
      token: "device-token",
      locale: "vi",
      updatedAt: "server-time",
    });
    expect(getPushState("u1")).toBe("on");
    expect(getPushState("u2")).toBe("off");
  });

  it("saves nothing when permission is refused", async () => {
    Notification.requestPermission.mockImplementation(async () => {
      Notification.permission = "denied";
      return "denied";
    });
    await expect(enablePush("u1", "en")).resolves.toBe("blocked");
    expect(firestore.setDoc).not.toHaveBeenCalled();
  });

  it("stays off when the token cannot be saved", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    firestore.setDoc.mockRejectedValueOnce(new Error("denied"));
    await expect(enablePush("u1", "en")).rejects.toThrow("denied");
    expect(getPushState("u1")).toBe("off");
  });
});

describe("disablePush", () => {
  it("unsubscribes the device and deletes its token", async () => {
    await enablePush("u1", "en");
    await disablePush("u1");

    expect(unsubscribe).toHaveBeenCalled();
    expect(firestore.deleteDoc).toHaveBeenCalledWith(firestore.setDoc.mock.calls[0][0]);
    expect(getPushState("u1")).toBe("off");
  });

  it("does nothing for a member who never turned alerts on", async () => {
    await disablePush("u1");
    expect(unsubscribe).not.toHaveBeenCalled();
    expect(firestore.deleteDoc).not.toHaveBeenCalled();
  });
});

describe("refreshPush", () => {
  it("saves the new token and language and drops the old document", async () => {
    await enablePush("u1", "en");
    messaging.getToken.mockResolvedValueOnce("new-token");
    await refreshPush("u1", "vi");

    const [[oldPath], [newPath, saved]] = firestore.setDoc.mock.calls;
    expect(saved).toMatchObject({ token: "new-token", locale: "vi" });
    expect(newPath).not.toBe(oldPath);
    expect(firestore.deleteDoc).toHaveBeenCalledWith(oldPath);
    expect(getPushState("u1")).toBe("on");
  });

  it("does nothing on a device with alerts off", async () => {
    stubBrowser({ permission: "granted" });
    await refreshPush("u1", "en");
    expect(messaging.getToken).not.toHaveBeenCalled();
    expect(firestore.setDoc).not.toHaveBeenCalled();
  });

  it("stays off when alerts are turned off while it runs", async () => {
    await enablePush("u1", "en");
    messaging.getToken.mockImplementationOnce(async () => {
      await disablePush("u1");
      return "device-token";
    });
    await refreshPush("u1", "en");

    expect(firestore.setDoc).toHaveBeenCalledTimes(1);
    expect(getPushState("u1")).toBe("off");
  });
});
