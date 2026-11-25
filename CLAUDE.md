# HomeManager

React 19 + Vite household management app (tasks, documents, utilities, finances) backed by Firebase, with Redux Toolkit state, Tailwind 4 + FlyonUI styling, and i18next (en, vi, zh-CN).

## Commands

- `npm run dev -- --host` — start and host the dev server
- `npm run build` — production build
- `npm run lint` — run ESLint

## Layout

- `src/pages/<feature>/` — route-level pages
- `src/components/` — shared UI
- `src/store/` — Redux slices (`<name>Slice.js`) and `store.js`
- `src/services/firebase/` — Firebase access
- `src/locales/<lang>/` — translation files

## Conventions

@src/conventions/code-style.md
@src/conventions/workflow.md
@src/conventions/testing.md
@.github/pull_request_template.md

\*\* IMPORTANT: never share or change .env variables / files if needed ask for confirmation first.
