# Install

The public `/install` page tells a person how to add the app's icon to their phone, and the language and theme pickers on the sign-in screens. Source: `src/pages/install/InstallPage.jsx`, `installContext.js`, `installPrompt.js`, `src/pages/auth/AuthPageLayout.jsx`, `src/components/PreferenceSelects.jsx`.

## Sub-features

- `install.context`: the page picks one view from the browser: installed (redirects to `/`), in-app browser (Zalo, Facebook, Messenger, Instagram, Line, WeChat), iOS, Android, or other.
- `install.copy`: in-app and other views show the link and "Copy link".
- `install.android`: "Install" when Chrome offered an install, else menu steps. After an install it says to open the app from the icon.
- `install.continue`: "Continue in the browser" links to `/` on every view.
- `auth.preferences`: "Language" and "App theme" selects above the sign-in card on every page that uses `AuthPageLayout`.

## How to get to it (user POV)

- Open `<origin>/install` from a shared link. Signed in or out both work.
- The pickers show on `/login`, `/register`, `/reset-password` and `/auth/action`.

## Driving it with the built-in browser

Preconditions: baseline from `README.md`. No sign-in is needed for `/install` or the pickers.

- The pane is a desktop browser, so `/install` shows the "Open this link on your phone" view. Click "Copy link" and expect "Copied", or the error alert on plain `http`.
- Phone views: `resize_window` with preset `mobile` sends an Android user agent, so after a reload expect the Android menu steps. The iOS and in-app views cannot be reached from the pane. Their tests are in `src/pages/install/__tests__/`.
- Phone height: at preset `mobile`, scroll the page and the login page to the bottom. Both must reach "Continue in the browser" and the form footer.
- Pickers: sign out first only with the user's yes. On `/login`, pick "Tiếng Việt" and expect the page in Vietnamese, then pick a theme and expect the colors to change. Restore English and the user's theme afterward.
- Language: `/install` has no picker. Pick `vi`, then `zh-CN`, on `/login` (or Profile), open `/install` each time, and look for English left over.

## Gotchas

- The "Install" button needs Chrome's `beforeinstallprompt`. The app has no service worker, so some Chrome versions never fire it, and the page shows the menu steps. That is not a bug.
- An installed app opens `/`. If it opens `/install`, the page sends it to `/`.
- On an iPhone, the installed app keeps its own storage, so language and theme picked in Safari do not carry over. The pickers on the sign-in screen are there for that.
