import { describe, expect, it } from "vitest";
import { detectInstallContext } from "../installContext";

const UA = {
  iPhone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  // iPadOS Safari asks for desktop sites, so it reports a Mac.
  mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
  android:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
  zaloAndroid:
    "Mozilla/5.0 (Linux; Android 13; SM-A536E Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/125.0.6422.165 Mobile Safari/537.36 Zalo android/12100626 ZaloTheme/light ZaloLanguage/vn",
  zaloIPhone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Zalo iOS/552 ZaloTheme/light ZaloLanguage/vn",
  messengerIPhone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/MessengerForiOS;FBAV/466.0.0.39.109;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/17.5;FBLC/vi_VN]",
  messengerAndroid:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/125.0.6422.165 Mobile Safari/537.36 [FB_IAB/Orca-Android;FBAV/460.0.0.48.109;]",
  facebookAndroid:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/125.0.6422.165 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/470.0.0.43.108;]",
  instagram:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 334.0.4.32.98 (iPhone15,2; iOS 17_5; vi_VN)",
  line: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.9.0",
  weChat:
    "Mozilla/5.0 (Linux; Android 13; V2148A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/116.0.0.0 Mobile Safari/537.36 XWEB/1160065 MMWEBSDK/20231202 MicroMessenger/8.0.47.2560(0x28002F30) WeChat/arm64 Weixin NetType/WIFI Language/zh_CN",
  windowsChrome:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
};

describe("detectInstallContext", () => {
  it.each([
    ["an iPhone", { userAgent: UA.iPhone, maxTouchPoints: 5 }, "ios"],
    ["an iPad reporting a Mac", { userAgent: UA.mac, maxTouchPoints: 5 }, "ios"],
    ["a Mac", { userAgent: UA.mac, maxTouchPoints: 0 }, "other"],
    ["Android Chrome", { userAgent: UA.android, maxTouchPoints: 5 }, "android"],
    ["Zalo on Android", { userAgent: UA.zaloAndroid, maxTouchPoints: 5 }, "inApp"],
    ["Zalo on an iPhone", { userAgent: UA.zaloIPhone, maxTouchPoints: 5 }, "inApp"],
    ["Messenger on an iPhone", { userAgent: UA.messengerIPhone, maxTouchPoints: 5 }, "inApp"],
    ["Messenger on Android", { userAgent: UA.messengerAndroid, maxTouchPoints: 5 }, "inApp"],
    ["Facebook on Android", { userAgent: UA.facebookAndroid, maxTouchPoints: 5 }, "inApp"],
    ["Instagram", { userAgent: UA.instagram, maxTouchPoints: 5 }, "inApp"],
    ["Line", { userAgent: UA.line, maxTouchPoints: 5 }, "inApp"],
    ["WeChat", { userAgent: UA.weChat, maxTouchPoints: 5 }, "inApp"],
    ["desktop Chrome", { userAgent: UA.windowsChrome, maxTouchPoints: 0 }, "other"],
    ["an empty user agent", { userAgent: "" }, "other"],
  ])("places %s", (_name, input, expected) => {
    expect(detectInstallContext({ ...input, standalone: false })).toBe(expected);
  });

  it("reads the installed app as installed, whatever the browser", () => {
    expect(detectInstallContext({ userAgent: UA.iPhone, maxTouchPoints: 5, standalone: true })).toBe(
      "installed",
    );
    expect(detectInstallContext({ userAgent: UA.android, maxTouchPoints: 5, standalone: true })).toBe(
      "installed",
    );
  });
});
