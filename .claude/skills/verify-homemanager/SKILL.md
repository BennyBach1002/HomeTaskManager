---
name: verify-homemanager
description: Drive the HomeManager web app (React 19 + Vite + live Firebase) in the Claude app's built-in browser pane to prove a change works. Use after editing any page, slice or service, or when asked to test, verify or screenshot HomeManager.
---

# Verify HomeManager

Surface: a browser web app (Vite dev server, `http://localhost:5173`). Data is **live Firebase** (Auth, Firestore, Storage), not a local database. This skill extends `src/conventions/testing.md`; if they disagree, the conventions file wins.

Read `features/README.md` first, then the file for the feature you changed.

## Launch

1. Check whether it is already running: `curl -s -o /dev/null -w "%{http_code}" http://localhost:5173/`. A `200` means reuse it. Do not start a second one.
2. Otherwise start it with `preview_start` using the `homemanager-dev` entry in `.claude/launch.json` (`npm run dev -- --host`, port 5173). Never start the dev server with Bash.
3. Ready means the page renders the login form or the home page, not only that the port answers. Check with `get_page_text`.
4. Before driving, run `npm run lint` and `npm run build`. Both must pass first (workflow rule 5).

Requirements: a `.env` with the `VITE_FIREBASE_*` keys already exists. Never read, print, copy or change `.env` files. Ask the user first if one is missing.

## Doctor

Read-only. Run before driving whenever something looks off:

- `curl -s -o /dev/null -w "%{http_code}" http://localhost:5173/` is `200`.
- `tabs_context` shows a tab whose origin is `http://localhost:5173`.
- `read_console_messages` with `onlyErrors: true` shows no Firebase config or auth errors.
- The page is not the login form. If it is, the session is signed out (see Drive, step 2).

## Drive

Tools: the built-in browser (`mcp__Claude_Browser__*`). Show the pane so the user can watch.

1. `preview_start` (or `navigate` to `http://localhost:5173`).
2. **Login is live Firebase Auth. You never type the password.** If the login form shows, ask the user to sign in on it in the pane with the test account, wait for their reply, then continue. The sign-in is remembered in the pane.
3. Go to the changed page by route (see `features/README.md`). Routes are protected, so a signed-out visit redirects to the login page.
4. Use accessible names, not coordinates. Stable handles in this app: `aria-label` values such as "Add task", "Add expense", "Add document", "Back", "Search by name", "Edit payment", "Delete payment". Use `find` or `read_page` to get refs, then `computer` or `form_input`.
5. Check, in this order (from `testing.md`):
   - loading (`SkeletonScreen`), error (message plus a retry, never a blank or zero-filled page) and empty (explanation plus an Add action) states, per workflow rule 9;
   - the main actions work and the result shows where it should (for example a new expense appears on Finance);
   - the page in `vi` and `zh-CN` with no untranslated English or raw keys. Switch language in the Profile page;
   - phone width: `resize_window` with preset `mobile`, then back to `desktop`;
   - `read_console_messages` has no errors.
6. To see a loading or error state, use `read_network_requests` to confirm the request, or throttle by reloading. Do not break Firebase rules or data to force an error.

## Evidence

Save proof under `.claude/skills/verify-homemanager/evidence/<date>-<feature>/` (gitignored by the cleanup note below). For each proof:

- `computer` screenshot after the action, with the page identity visible (title or route).
- `read_page` text or `get_page_text` for the resulting state, not only the final screenshot.
- For a mutation, a second view of the stored value: reload the page and confirm the record is still there, or open the list page where it should appear.
- `read_console_messages` output (clean or listing the errors).
- Use the real user path. No Redux devtools setters, no direct Firestore writes, no edits to `localStorage`.

## Cleanup

- Delete every record you created (tasks, documents, expenses) through the UI's own delete action. Never edit or delete household data you did not create. Do not change members, roles or account settings.
- Name every test record with the prefix `verify-` so you and the user can find leftovers.
- Reset the viewport: `resize_window` preset `desktop`. Reset the language you switched to the one you started in.
- Stop only the dev server you started (`preview_stop` with its `serverId`). Never stop one you did not start. Never kill processes by name.
- Do not delete the `evidence/` folder. Keep it out of git (add `.claude/skills/verify-homemanager/evidence/` to `.gitignore` only with the user's OK).

## Gotchas

- Isolation: the Firebase project is shared. Two agents driving the same account see each other's records. Run one verification at a time and only touch `verify-` records.
- The AI chat page and Aqara smart home page call server routes (`/api/chat`, Aqara API) that need server-only keys in `.env`. If those keys are missing, report the page as not verifiable instead of passing it.
- Do not report a feature as verified through a different entry point than the one the feature file lists.

## Helpers

None. This skill ships no scripts. All driving uses the built-in browser tools and the commands shown above.
