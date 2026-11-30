// Zalo, Facebook and Messenger (FBAN, FBAV, FB_IAB), Instagram, Line and WeChat
// open links in their own browser, which cannot add an icon to the home screen.
const IN_APP_BROWSER = /Zalo|FBAN|FBAV|FB_IAB|Instagram|\bLine\/|MicroMessenger/;

// Where the install page is being read: "installed", "inApp", "ios", "android" or
// "other". The checks run in that order, so an in-app browser on an iPhone is "inApp".
export function detectInstallContext({ userAgent = "", maxTouchPoints = 0, standalone = false }) {
  if (standalone) return "installed";
  if (IN_APP_BROWSER.test(userAgent)) return "inApp";
  // iPadOS reports a Mac user agent. A Mac has no touch screen.
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) {
    return "ios";
  }
  if (/Android/.test(userAgent)) return "android";
  return "other";
}
