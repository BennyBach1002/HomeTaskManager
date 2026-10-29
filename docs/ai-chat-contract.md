# AI Chat – Shared Contract

All four agents read this file first and follow it exactly. It is shared; do not edit it
(report needed changes in your final message instead).

## Names (use exactly these)

- Route: `/chat`
- Page: `src/pages/chat/ChatPage.jsx` — named export `ChatPage`
- Slice: `src/store/chatSlice.js` — slice name `chat`, registered in `src/store/store.js`
- AI service: `src/services/ai/chatService.js` — named export `sendMessage(messages)`
  returning `Promise<{ role: 'assistant', content: string }>`. Stub for now (no real API
  call, no API key); the Claude API is plugged in here later.
- Translation keys: `chat.*` (chat + navbar agents), `home.aiLogs.*` (home agent)
- AI log shape: `{ id, type, message, createdAt }` where `type` is `'chat' | 'error'`
- Nav label key: `chat.nav` (icon via `TablerIcon`)

## Ownership (create/edit ONLY your own files)

| Agent  | Branch                | Owns |
|--------|-----------------------|------|
| chat   | `feature/ai-chat`     | `src/pages/chat/`, `src/store/chatSlice.js`, `src/services/ai/`, `/chat` route in `src/App.jsx`, `store.js` registration |
| navbar | `feature/ai-navbar`   | nav link to `/chat` in `src/components/AppLayout.jsx` and `src/components/BottomNav.jsx` only |
| tests  | `feature/ai-tests`    | test files, test runner config, `package.json` / lockfile (only this agent may touch them) |
| home   | `feature/ai-home-logs`| `src/pages/home/`, any new log slice/service it needs, log rules in `src/firebase.rule` |

## Shared files (append only, keep edits minimal)

- `src/locales/{en,vi,zh-CN}/translation.json` — add only keys under your own namespace, in all three locales.
- `chat.nav` — the navbar agent adds this key (en, vi, zh-CN); the chat agent adds the other `chat.*` keys.
- `src/store/store.js` — chat agent registers `chat`; home agent registers its own log slice if needed.
- `src/App.jsx` — chat agent only.

## Rules

- Follow `CLAUDE.md` and `src/conventions/*` (named exports, `useTranslation`, Tailwind/FlyonUI, `TablerIcon`, Firebase only in `src/services/`).
- Every page that loads data handles loading (`SkeletonScreen`), error (message + retry) and empty states.
- Do not read, change or copy `.env`. Do not change Firebase config.
- Do not edit files owned by another agent. If you need a change there, say so in your final report.
- The navbar and home agents may import `ChatPage` / `chatService` only by the names above; those files may not exist on your branch until merge.
- Run `npm run lint` and `npm run build` before calling your work done (the build may warn about a missing `ChatPage` import on non-chat branches; that resolves on merge).
- Commit to your own branch. Do not push or merge.

## Merge order

1. `feature/ai-chat`
2. `feature/ai-navbar`
3. `feature/ai-home-logs`
4. `feature/ai-tests`
